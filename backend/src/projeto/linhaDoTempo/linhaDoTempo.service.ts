import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hojeNoEscritorio } from '../../utils/datas.js';
import { ORDEM_FASES } from '../fase/fase.service.js';
import { IFluxo, validarFluxo } from '../fase/fluxo.js';
import { copiarTemplates } from './copiaTemplates.js';

/** Etapa criada à mão na linha do tempo do projeto */
export class ILinhaDoTempo {
    @ApiProperty({ description: 'Tipo de serviço da etapa, mostrado no card', example: 3 })
    @IsInt()
    tipoServicoId!: number;

    @ApiProperty({ description: 'Fase (coluna) da etapa. A etapa entra no fim da coluna', example: 2 })
    @IsInt()
    faseId!: number;

    @ApiPropertyOptional({ description: 'Imóvel do contrato a que a etapa se refere. Vazio: o projeto todo (ADR 016)', example: 5, nullable: true })
    @IsOptional()
    @IsInt()
    imovelId?: number | null;

    @ApiProperty({ description: 'Título da etapa', example: 'Ajustes pedidos pela prefeitura' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição da etapa', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;
}

/** Mudanças numa etapa da linha do tempo. A posição e a fase mudam pelo PUT do fluxo */
export class ILinhaDoTempoParcial {
    @ApiPropertyOptional({ description: 'Tipo de serviço da etapa', example: 3 })
    @IsOptional()
    @IsInt()
    tipoServicoId?: number;

    @ApiPropertyOptional({ description: 'Imóvel do contrato a que a etapa se refere. Nulo: o projeto todo', example: 5, nullable: true })
    @IsOptional()
    @IsInt()
    imovelId?: number | null;

    @ApiPropertyOptional({ description: 'Título da etapa', example: 'Ajustes pedidos pela prefeitura' })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo?: string;

    @ApiPropertyOptional({ description: 'Descrição da etapa', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Marca (true) ou desmarca (false) a etapa como concluída. A data é a de hoje', example: true })
    @IsOptional()
    @IsBoolean()
    concluida?: boolean;
}

const OS_DA_ETAPA = {
    where: { ativo: true },
    orderBy: { dataPrazo: 'asc' },
    select: {
        id: true,
        titulo: true,
        dataPrazo: true,
        responsavel: { select: { id: true, username: true } },
        situacao: { include: { categoria: true } },
    },
} satisfies Prisma.LinhaDoTempo$ordensDeServicoArgs;

const ENDERECO = { select: { id: true, logradouro: true, numero: true, complemento: true, bairro: true, cidade: true, estado: true, cep: true } } as const;

const INCLUDE_ITEM = {
    tipoServico: { select: { id: true, titulo: true } },
    imovel: ENDERECO,
    fase: true,
    ordensDeServico: OS_DA_ETAPA,
} satisfies Prisma.LinhaDoTempoInclude;

/** A etapa só se refere a um imóvel do contrato do projeto (ADR 016) */
function validarImovelDoProjeto(projeto: { contrato: { imoveis: { imovelId: number }[] } }, imovelId: number) {
    if (!projeto.contrato.imoveis.some(i => i.imovelId === imovelId)) {
        throw new BadRequestException('O imóvel não é do contrato deste projeto.');
    }
}

@Injectable()
export class LinhaDoTempoService {
    constructor(private readonly prisma: PrismaService) { }

    /**
     * Fluxograma do projeto: as fases (colunas), as etapas ativas com as OS de cada uma e as setas.
     * As fases desativadas que ainda têm etapa no projeto continuam como coluna.
     * `imoveis`: os imóveis do contrato, na ordem, para filtrar e identificar os cards (ADR 016).
     */
    async linhaDoTempoBuscarPorProjeto(projetoId: number) {
        try {
            const projeto = await this.buscarProjeto(projetoId);
            const itens = await this.prisma.linhaDoTempo.findMany({
                where: { projetoId, ativo: true },
                orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
                include: INCLUDE_ITEM,
            });
            const ids = itens.map(i => i.id);
            const [fases, conexoes] = await Promise.all([
                this.prisma.fase.findMany({
                    where: { OR: [{ ativo: true }, { id: { in: itens.flatMap(i => (i.faseId ? [i.faseId] : [])) } }] },
                    orderBy: ORDEM_FASES,
                }),
                this.prisma.linhaDoTempoConexao.findMany({
                    where: { origemId: { in: ids }, destinoId: { in: ids } },
                    select: { origemId: true, destinoId: true },
                }),
            ]);
            const imoveis = projeto.contrato.imoveis.map(({ ordem, imovel }) => ({ ordem, imovel }));
            return { projetoId, fases, imoveis, itens, conexoes };
        } catch (erro) {
            throw erro;
        }
    }

    /** Etapa nova, feita à mão no projeto, no fim da coluna da fase */
    async linhaDoTempoCadastrar(projetoId: number, data: ILinhaDoTempo) {
        try {
            const projeto = await this.buscarProjeto(projetoId);
            if (data.imovelId) validarImovelDoProjeto(projeto, data.imovelId);
            await this.validarTipo(data.tipoServicoId);
            await this.validarFases([data.faseId]);
            const ultima = await this.prisma.linhaDoTempo.aggregate({
                where: { projetoId, faseId: data.faseId, ativo: true },
                _max: { ordem: true },
            });
            return await this.prisma.linhaDoTempo.create({
                data: {
                    projetoId,
                    imovelId: data.imovelId ?? null,
                    tipoServicoId: data.tipoServicoId,
                    faseId: data.faseId,
                    titulo: data.titulo.trim(),
                    descricao: data.descricao?.trim() || null,
                    ordem: (ultima._max.ordem ?? 0) + 1,
                },
                include: INCLUDE_ITEM,
            });
        } catch (erro) {
            throw erro;
        }
    }

    async linhaDoTempoAtualizar(projetoId: number, itemId: number, data: ILinhaDoTempoParcial) {
        try {
            const atual = await this.buscarItem(projetoId, itemId);
            if (data.tipoServicoId !== undefined && data.tipoServicoId !== atual.tipoServicoId) {
                await this.validarTipo(data.tipoServicoId);
            }
            if (data.imovelId) validarImovelDoProjeto(await this.buscarProjeto(projetoId), data.imovelId);
            return await this.prisma.linhaDoTempo.update({
                where: { id: itemId },
                data: {
                    ...(data.tipoServicoId !== undefined && { tipoServicoId: data.tipoServicoId }),
                    ...(data.imovelId !== undefined && { imovelId: data.imovelId }),
                    ...(data.titulo !== undefined && { titulo: data.titulo.trim() }),
                    ...(data.descricao !== undefined && { descricao: data.descricao?.trim() || null }),
                    ...(data.concluida !== undefined && { dataConclusao: data.concluida ? hojeNoEscritorio() : null }),
                },
                include: INCLUDE_ITEM,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Tira a etapa do fluxograma (desativa) e as setas dela. Etapa com OS ativa não sai. */
    async linhaDoTempoDeletar(projetoId: number, itemId: number) {
        try {
            const item = await this.buscarItem(projetoId, itemId);
            if (item.ordensDeServico.length) {
                throw new ConflictException('A etapa tem OS ativas: mude a etapa delas ou desative-as antes de remover.');
            }
            await this.prisma.$transaction([
                this.prisma.linhaDoTempoConexao.deleteMany({ where: { OR: [{ origemId: itemId }, { destinoId: itemId }] } }),
                this.prisma.linhaDoTempo.update({ where: { id: itemId }, data: { ativo: false } }),
            ]);
            return { id: itemId };
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Grava o fluxograma montado no projeto: fase e posição de cada etapa enviada e as setas entre elas.
     * As setas entre as etapas enviadas são substituídas.
     */
    async linhaDoTempoSalvarFluxo(projetoId: number, data: IFluxo) {
        try {
            await this.buscarProjeto(projetoId);
            const conexoes = validarFluxo(data);
            const ids = data.posicoes.map(p => p.id);
            const doProjeto = await this.prisma.linhaDoTempo.count({ where: { id: { in: ids }, projetoId, ativo: true } });
            if (doProjeto !== ids.length) {
                throw new NotFoundException('Alguma etapa enviada não é deste projeto ou foi removida.');
            }
            await this.validarFases(data.posicoes.map(p => p.faseId));

            await this.prisma.$transaction(async (tx) => {
                for (const { id, faseId, ordem } of data.posicoes) {
                    await tx.linhaDoTempo.update({ where: { id }, data: { faseId, ordem } });
                }
                await tx.linhaDoTempoConexao.deleteMany({ where: { origemId: { in: ids }, destinoId: { in: ids } } });
                if (conexoes.length) await tx.linhaDoTempoConexao.createMany({ data: conexoes });
            });
            return await this.linhaDoTempoBuscarPorProjeto(projetoId);
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Traz para o projeto, por imóvel do contrato, as etapas dos templates dos tipos dele que ainda não estão nele.
     * Serve aos projetos criados antes dos templates e às etapas novas do template.
     */
    async linhaDoTempoCopiarTemplates(projetoId: number) {
        try {
            const projeto = await this.buscarProjeto(projetoId);
            const copiadas = await this.prisma.$transaction(tx =>
                copiarTemplates(tx, projetoId, projeto.contrato.imoveis.map(i => ({
                    imovelId: i.imovelId,
                    tipoServicoIds: i.tiposServico.map(t => t.tipoServicoId),
                }))),
            );
            return { copiadas, ...(await this.linhaDoTempoBuscarPorProjeto(projetoId)) };
        } catch (erro) {
            throw erro;
        }
    }

    private async buscarProjeto(projetoId: number) {
        const projeto = await this.prisma.projeto.findFirst({
            where: { id: projetoId, ativo: true },
            select: {
                id: true,
                contrato: {
                    select: {
                        imoveis: {
                            orderBy: { ordem: 'asc' },
                            select: { imovelId: true, ordem: true, imovel: ENDERECO, tiposServico: { select: { tipoServicoId: true } } },
                        },
                    },
                },
            },
        });
        if (!projeto) {
            throw new NotFoundException(`Projeto com ID ${projetoId} não encontrado.`);
        }
        return projeto;
    }

    private async buscarItem(projetoId: number, itemId: number) {
        const item = await this.prisma.linhaDoTempo.findFirst({ where: { id: itemId, projetoId, ativo: true }, include: INCLUDE_ITEM });
        if (!item) {
            throw new NotFoundException(`Etapa ${itemId} não encontrada na linha do tempo do projeto ${projetoId}.`);
        }
        return item;
    }

    private async validarTipo(tipoServicoId: number) {
        if (!(await this.prisma.tipoServico.findFirst({ where: { id: tipoServicoId, ativo: true }, select: { id: true } }))) {
            throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
        }
    }

    private async validarFases(faseIds: number[]) {
        const unicas = [...new Set(faseIds)];
        const ativas = await this.prisma.fase.count({ where: { id: { in: unicas }, ativo: true } });
        if (ativas !== unicas.length) {
            throw new BadRequestException('Escolha uma fase ativa para cada etapa.');
        }
    }
}
