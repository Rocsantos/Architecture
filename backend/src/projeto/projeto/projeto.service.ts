import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType, PickType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { SITUACAO_CONTRATO } from '../../contrato/contrato/contrato.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { INCLUDE_OS, IOrdemDeServico, OrdemDeServicoService } from '../ordemDeServico/ordemDeServico.service.js';

/** OS confirmada na criação do projeto. Projeto, cliente e imóvel vêm do contrato. */
export class IOrdemDoProjeto extends OmitType(IOrdemDeServico, [
    'projetoId', 'clienteId', 'imovelId', 'ativo', 'dataRecebido', 'dataFinalizacao',
] as const) { }

export class IProjeto {
    @ApiProperty({ description: 'ID do contrato assinado de onde o projeto nasce', example: 7 })
    @IsInt()
    contratoId!: number;

    @ApiProperty({ description: 'Título do projeto', example: 'Reforma da residência' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Observação interna', example: 'Cliente pediu prioridade na aprovação', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    observacao?: string | null;

    @ApiProperty({
        description: 'OS confirmadas pelo usuário, em geral a partir de GET /projeto/sugestao/:contratoId. Pode ser vazia',
        type: () => [IOrdemDoProjeto],
    })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IOrdemDoProjeto)
    ordens!: IOrdemDoProjeto[];
}

export class IProjetoParcial extends PartialType(PickType(IProjeto, ['titulo', 'observacao'] as const)) { }

export interface IProjetoFiltro {
    clienteId?: number;
    titulo?: string;
    /** Projetos com alguma OS ativa em que o usuário é responsável ou revisor */
    usuarioId?: string;
    tipoServicoId?: number;
}

/** OS sugerida: uma por tipo filho de cada tipo do contrato; tipo sem filhos sugere ele mesmo */
export interface OrdemSugerida {
    titulo: string;
    tipoServicoId: number;
    /** Tipo do contrato que originou a sugestão, quando ela vem de um tipo filho */
    tipoPai: { id: number; titulo: string } | null;
}

const INCLUDE_PROJETO_LISTA = {
    contrato: {
        select: {
            id: true,
            titulo: true,
            cliente: {
                select: {
                    id: true,
                    email: true,
                    pf: { select: { id: true, nome: true, cpf: true } },
                    pj: { select: { id: true, razaoSocial: true, cnpj: true } },
                },
            },
            imovel: { include: { endereco: true } },
            tiposServico: { include: { tipoServico: { select: { id: true, titulo: true } } } },
        },
    },
    _count: { select: { ordensDeServico: { where: { ativo: true } } } },
} satisfies Prisma.ProjetoInclude;

const INCLUDE_PROJETO = {
    ...INCLUDE_PROJETO_LISTA,
    ordensDeServico: { where: { ativo: true }, include: INCLUDE_OS, orderBy: { dataPrazo: 'asc' } },
} satisfies Prisma.ProjetoInclude;

const SO_ASSINADO = 'O projeto só nasce de contrato assinado.';

@Injectable()
export class ProjetoService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly ordemDeServicoService: OrdemDeServicoService,
    ) { }

    async projetoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IProjetoFiltro = {}) {
        try {
            const contrato: Prisma.ContratoWhereInput = {
                ...(filtros.clienteId && { clienteId: filtros.clienteId }),
                ...(filtros.tipoServicoId && { tiposServico: { some: { tipoServicoId: filtros.tipoServicoId } } }),
            };
            const where: Prisma.ProjetoWhereInput = {
                ativo: true,
                ...(Object.keys(contrato).length > 0 && { contrato }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
                ...(filtros.usuarioId && {
                    ordensDeServico: {
                        some: { ativo: true, OR: [{ responsavelId: filtros.usuarioId }, { revisorId: filtros.usuarioId }] },
                    },
                }),
            };
            const [total, projetos] = await Promise.all([
                this.prisma.projeto.count({ where }),
                this.prisma.projeto.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { id: 'desc' },
                    include: INCLUDE_PROJETO_LISTA,
                }),
            ]);
            return { total, pagina, tamanho, projetos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Projeto com o contrato e as OS ativas, pelo prazo */
    async projetoBuscarPorId(id: number, client: Prisma.TransactionClient = this.prisma) {
        try {
            const projeto = await client.projeto.findFirst({ where: { id, ativo: true }, include: INCLUDE_PROJETO });
            if (!projeto) {
                throw new NotFoundException(`Projeto com ID ${id} não encontrado.`);
            }
            return projeto;
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * OS sugeridas para o contrato (regra 3): uma por tipo filho de cada tipo do contrato.
     * Tipo sem filhos sugere uma OS dele mesmo (ADR 008). Um filho comum a dois tipos aparece uma vez.
     * Nada é gravado aqui: o usuário ajusta e confirma no POST /projeto.
     */
    async projetoBuscarSugestao(contratoId: number) {
        try {
            const contrato = await this.prisma.contrato.findFirst({
                where: { id: contratoId, ativo: true },
                include: {
                    situacao: true,
                    projeto: { select: { id: true } },
                    tiposServico: {
                        include: {
                            tipoServico: {
                                include: { associados: { include: { associado: true } } },
                            },
                        },
                    },
                },
            });
            if (!contrato) {
                throw new NotFoundException(`Contrato com ID ${contratoId} não encontrado.`);
            }
            this.exigirContratoLivre(contrato);

            const pais = contrato.tiposServico.map(t => t.tipoServico).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
            const vistos = new Set<number>();
            const ordens: OrdemSugerida[] = [];
            for (const pai of pais) {
                const filhos = pai.associados
                    .map(a => a.associado)
                    .filter(filho => filho.ativo)
                    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
                for (const tipo of filhos.length ? filhos : [pai]) {
                    if (vistos.has(tipo.id)) continue;
                    vistos.add(tipo.id);
                    ordens.push({ titulo: tipo.titulo, tipoServicoId: tipo.id, tipoPai: filhos.length ? { id: pai.id, titulo: pai.titulo } : null });
                }
            }
            return { contratoId, titulo: contrato.titulo, ordens };
        } catch (erro) {
            throw erro;
        }
    }

    /** Cria o projeto do contrato assinado e as OS confirmadas, numa transação (regras 2 e 3). */
    async projetoCadastrar(data: IProjeto) {
        try {
            const contrato = await this.prisma.contrato.findFirst({
                where: { id: data.contratoId, ativo: true },
                select: { clienteId: true, imovelId: true, situacao: true, projeto: { select: { id: true } } },
            });
            if (!contrato) {
                throw new NotFoundException(`Contrato com ID ${data.contratoId} não encontrado.`);
            }
            this.exigirContratoLivre(contrato);

            return await this.prisma.$transaction(async (tx) => {
                const projeto = await tx.projeto.create({
                    data: { contratoId: data.contratoId, titulo: data.titulo, observacao: data.observacao },
                    select: { id: true },
                });
                const projetoDaOS = { id: projeto.id, contrato: { clienteId: contrato.clienteId, imovelId: contrato.imovelId } };
                for (const ordem of data.ordens) {
                    await this.ordemDeServicoService.ordemDeServicoCriarNoProjeto(tx, projetoDaOS, ordem);
                }
                return this.projetoBuscarPorId(projeto.id, tx);
            });
        } catch (erro) {
            // Dois cadastros ao mesmo tempo: o contratoId único recusa o segundo
            if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
                throw new ConflictException('Este contrato já tem projeto.');
            }
            throw erro;
        }
    }

    async projetoAtualizar(id: number, data: IProjetoParcial) {
        try {
            await this.projetoBuscarPorId(id);
            await this.prisma.projeto.update({
                where: { id },
                data: {
                    ...(data.titulo !== undefined && { titulo: data.titulo }),
                    ...(data.observacao !== undefined && { observacao: data.observacao }),
                },
            });
            return await this.projetoBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o projeto. As OS precisam ser desativadas antes, para não ficarem soltas. */
    async projetoDeletar(id: number) {
        try {
            const projeto = await this.projetoBuscarPorId(id);
            if (projeto._count.ordensDeServico > 0) {
                throw new ConflictException('Desative as OS do projeto antes de desativá-lo.');
            }
            await this.prisma.projeto.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    /** Regra 2: só contrato assinado, e no máximo um projeto por contrato. */
    private exigirContratoLivre(contrato: { situacao: { codigo: string }; projeto: { id: number } | null }) {
        if (contrato.situacao.codigo !== SITUACAO_CONTRATO.ASSINADO) {
            throw new ConflictException(SO_ASSINADO);
        }
        if (contrato.projeto) {
            throw new ConflictException(`O contrato já tem o projeto nº ${contrato.projeto.id}.`);
        }
    }
}
