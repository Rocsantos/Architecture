import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ORDEM_FASES } from '../fase/fase.service.js';
import { IFluxo, validarFluxo } from '../fase/fluxo.js';

export class IEtapa {
    @ApiProperty({ description: 'ID do tipo de serviço ao qual a etapa pertence', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiProperty({ description: 'Fase (coluna do fluxograma) da etapa', example: 2 })
    @IsInt()
    faseId!: number;

    @ApiProperty({ description: 'Título da etapa do serviço', example: 'Estudo preliminar' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada da etapa', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Indica se a etapa está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class IEtapaParcial extends PartialType(IEtapa) { }

export interface IEtapaFiltro {
    tipoServicoId?: number;
    titulo?: string;
}

const INCLUDE_ETAPA = { tipoServico: { select: { id: true, titulo: true } }, fase: true } satisfies Prisma.EtapaInclude;

@Injectable()
export class EtapaService {
    constructor(private readonly prisma: PrismaService) { }

    /** Etapas ativas por tipo de serviço, na ordem das colunas e dos cards */
    async etapaBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IEtapaFiltro = {}) {
        try {
            const where: Prisma.EtapaWhereInput = {
                ativo: true,
                ...(filtros.tipoServicoId && { tipoServicoId: filtros.tipoServicoId }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
            };
            const [total, etapas] = await Promise.all([
                this.prisma.etapa.count({ where }),
                this.prisma.etapa.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ tipoServicoId: 'asc' }, { fase: { ordem: 'asc' } }, { ordem: 'asc' }, { id: 'asc' }],
                    include: INCLUDE_ETAPA,
                }),
            ]);
            return { total, pagina, tamanho, etapas };
        } catch (erro) {
            throw erro;
        }
    }

    async etapaBuscarPorId(id: number) {
        try {
            const etapa = await this.prisma.etapa.findUnique({ where: { id }, include: INCLUDE_ETAPA });
            if (!etapa) {
                throw new NotFoundException(`Etapa com ID ${id} não encontrada.`);
            }
            return etapa;
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Template do tipo de serviço (ADR 013): as fases, as etapas ativas e as setas entre elas.
     * Com `comAssociados`, entram as etapas dos tipos filhos, que o pai acumula nas mesmas fases.
     */
    async etapaBuscarFluxo(tipoServicoId: number, comAssociados = false) {
        try {
            const tipo = await this.prisma.tipoServico.findFirst({
                where: { id: tipoServicoId, ativo: true },
                select: { id: true, titulo: true, associados: { where: { associado: { ativo: true } }, select: { associado: { select: { id: true, titulo: true } } } } },
            });
            if (!tipo) {
                throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
            }
            const tipos = [{ id: tipo.id, titulo: tipo.titulo }, ...(comAssociados ? tipo.associados.map(a => a.associado) : [])];
            const etapas = await this.prisma.etapa.findMany({
                where: { ativo: true, tipoServicoId: { in: tipos.map(t => t.id) } },
                orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
                include: INCLUDE_ETAPA,
            });
            const ids = etapas.map(e => e.id);
            const [fases, conexoes] = await Promise.all([
                // As fases ativas e as desativadas que ainda têm etapa: a coluna continua aparecendo
                this.prisma.fase.findMany({
                    where: { OR: [{ ativo: true }, { id: { in: etapas.flatMap(e => (e.faseId ? [e.faseId] : [])) } }] },
                    orderBy: ORDEM_FASES,
                }),
                this.prisma.etapaConexao.findMany({
                    where: { origemId: { in: ids }, destinoId: { in: ids } },
                    select: { origemId: true, destinoId: true },
                }),
            ]);
            return { tipoServicoId, tipos, fases, etapas, conexoes };
        } catch (erro) {
            throw erro;
        }
    }

    /** A etapa nova entra no fim da coluna da fase. */
    async etapaCadastrar(data: IEtapa) {
        try {
            await this.validarTipoServico(data.tipoServicoId);
            await this.validarFases([data.faseId]);
            return await this.prisma.etapa.create({
                data: {
                    tipoServicoId: data.tipoServicoId,
                    faseId: data.faseId,
                    titulo: data.titulo,
                    descricao: data.descricao,
                    ativo: data.ativo ?? true,
                    ordem: await this.proximaOrdem(data.faseId),
                },
                include: INCLUDE_ETAPA,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Trocar a fase leva a etapa para o fim da coluna nova. */
    async etapaAtualizar(id: number, data: IEtapaParcial) {
        try {
            const atual = await this.etapaBuscarPorId(id);
            const mudaTipo = data.tipoServicoId != null && data.tipoServicoId !== atual.tipoServicoId;
            const mudaFase = data.faseId != null && data.faseId !== atual.faseId;
            if (mudaTipo) await this.validarTipoServico(data.tipoServicoId!);
            if (mudaFase) await this.validarFases([data.faseId!]);

            return await this.prisma.etapa.update({
                where: { id },
                data: {
                    ...(mudaTipo && { tipoServicoId: data.tipoServicoId }),
                    ...(mudaFase && { faseId: data.faseId, ordem: await this.proximaOrdem(data.faseId!) }),
                    ...(data.titulo && { titulo: data.titulo }),
                    ...(data.descricao !== undefined && { descricao: data.descricao }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                },
                include: INCLUDE_ETAPA,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Grava o template montado no editor: fase e posição de cada etapa enviada e as setas entre elas.
     * As setas entre as etapas enviadas são substituídas; as que ligam a etapas de fora ficam.
     */
    async etapaSalvarFluxo(data: IFluxo) {
        try {
            const conexoes = validarFluxo(data);
            const ids = data.posicoes.map(p => p.id);
            const ativas = await this.prisma.etapa.count({ where: { id: { in: ids }, ativo: true } });
            if (ativas !== ids.length) {
                throw new NotFoundException('Alguma etapa enviada não existe ou está desativada.');
            }
            await this.validarFases(data.posicoes.map(p => p.faseId));

            await this.prisma.$transaction(async (tx) => {
                for (const { id, faseId, ordem } of data.posicoes) {
                    await tx.etapa.update({ where: { id }, data: { faseId, ordem } });
                }
                await tx.etapaConexao.deleteMany({ where: { origemId: { in: ids }, destinoId: { in: ids } } });
                if (conexoes.length) await tx.etapaConexao.createMany({ data: conexoes });
            });
            return { etapas: ids.length, conexoes: conexoes.length };
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa a etapa e tira as setas dela. Linhas do tempo já copiadas para projetos continuam. */
    async etapaDeletar(id: number) {
        try {
            await this.etapaBuscarPorId(id);
            await this.prisma.$transaction([
                this.prisma.etapaConexao.deleteMany({ where: { OR: [{ origemId: id }, { destinoId: id }] } }),
                this.prisma.etapa.update({ where: { id }, data: { ativo: false } }),
            ]);
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarTipoServico(tipoServicoId: number) {
        const tipo = await this.prisma.tipoServico.findFirst({ where: { id: tipoServicoId, ativo: true }, select: { id: true } });
        if (!tipo) {
            throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
        }
    }

    /** As fases precisam existir e estar ativas */
    private async validarFases(faseIds: number[]) {
        const unicas = [...new Set(faseIds)];
        if (!unicas.length) return;
        const ativas = await this.prisma.fase.count({ where: { id: { in: unicas }, ativo: true } });
        if (ativas !== unicas.length) {
            throw new BadRequestException('Escolha uma fase ativa para cada etapa.');
        }
    }

    private async proximaOrdem(faseId: number) {
        const ultima = await this.prisma.etapa.aggregate({ where: { faseId, ativo: true }, _max: { ordem: true } });
        return (ultima._max.ordem ?? 0) + 1;
    }
}
