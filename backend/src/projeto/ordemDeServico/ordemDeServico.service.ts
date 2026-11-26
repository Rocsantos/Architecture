import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { CARGO_ADMIN, cargoPermite, ENTIDADE } from '../../auth/permissao.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hojeNoEscritorio } from '../../utils/datas.js';
import { CATEGORIA_SITUACAO } from '../situacao/situacao.service.js';
import { CLIENTE_RESUMO } from '../../pessoas/cliente/cliente.service.js';
import { IMOVEL_RESUMO, validarImovelDoCliente } from '../imovel/imovel.service.js';

/** Códigos de `CategoriaDocumentoOS`, populada no seed (ADR 014) */
export const CATEGORIA_DOCUMENTO_OS = {
    ENTRADA: 'ENTRADA',
    SAIDA: 'SAIDA',
    REVISAO: 'REVISAO',
} as const;

type CodigoCategoriaDocumento = (typeof CATEGORIA_DOCUMENTO_OS)[keyof typeof CATEGORIA_DOCUMENTO_OS];

export class IServicoOS {
    @ApiPropertyOptional({ description: 'ID do serviço já vinculado (informar na edição para manter o item)', example: 1 })
    @IsOptional()
    @IsInt()
    id?: number;

    @ApiProperty({ description: 'ID do Tipo de Serviço', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiPropertyOptional({ description: 'Observações sobre o serviço', example: 'Incluir planta de cobertura', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    observacao?: string | null;
}

export class IOrdemDeServico {
    @ApiProperty({ description: 'ID do projeto. Toda OS nova nasce num projeto, e cliente e imóvel vêm do contrato dele', example: 1 })
    @IsInt()
    projetoId!: number;

    @ApiPropertyOptional({ description: 'Só para OS antiga, sem projeto. Na OS de projeto, vem do contrato', example: 1 })
    @IsOptional()
    @IsInt()
    clienteId?: number;

    @ApiPropertyOptional({ description: 'Só para OS antiga, sem projeto. Na OS de projeto, vem do contrato', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    imovelId?: number | null;

    @ApiProperty({ description: 'ID UUID do usuário responsável', example: '3f2b8c1e-7a4d-4e9b-9c2a-1d5e6f7a8b9c' })
    @IsUUID()
    responsavelId!: string;

    @ApiProperty({ description: 'ID UUID do usuário revisor', example: '3f2b8c1e-7a4d-4e9b-9c2a-1d5e6f7a8b9c' })
    @IsUUID()
    revisorId!: string;

    @ApiPropertyOptional({
        description: 'Situação inicial, fora da categoria Concluída. Depois de criada, a situação muda por PUT /os/:id/situacao',
        example: 1,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    situacaoId?: number | null;

    @ApiPropertyOptional({
        description: 'Etapa da linha do tempo do projeto em que a OS trabalha. Uma etapa pode ter várias OS. `null` tira a OS da etapa',
        example: 12,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    linhaDoTempoId?: number | null;

    @ApiPropertyOptional({ description: 'Só o ADMIN muda: a OS só conclui com algum documento anexado', default: false })
    @IsOptional()
    @IsBoolean()
    exigeDocumento?: boolean;

    @ApiProperty({ description: 'Título da ordem de serviço', example: 'Projeto residencial - Casa Silva' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada da ordem de serviço', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Indica se a OS está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'Data de início, preenchida à mão (ISO 8601)', example: '2026-11-10', nullable: true })
    @IsOptional()
    @IsDateString()
    dataInicio?: string | null;

    @ApiPropertyOptional({ description: 'Data de recebimento (ISO 8601)', example: '2026-11-04', nullable: true })
    @IsOptional()
    @IsDateString()
    dataRecebido?: string | null;

    @ApiPropertyOptional({ description: 'Data de finalização (ISO 8601). Gravada também quando o revisor conclui a OS', example: '2026-12-20', nullable: true })
    @IsOptional()
    @IsDateString()
    dataFinalizacao?: string | null;

    @ApiProperty({ description: 'Prazo de entrega, preenchido à mão (ISO 8601)', example: '2026-12-15' })
    @IsDateString()
    dataPrazo!: string;

    @ApiPropertyOptional({
        description: 'Serviços da OS. Na edição, a lista enviada substitui a atual: itens sem `id` são criados e itens ausentes são desativados.',
        type: () => [IServicoOS],
    })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IServicoOS)
    servicos?: IServicoOS[];
}

export class IOrdemDeServicoParcial extends PartialType(IOrdemDeServico) { }

/** Papel do usuário na OS, para restringir o filtro `usuarioId` */
export const PAPEL_OS = { RESPONSAVEL: 'responsavel', REVISOR: 'revisor' } as const;
export type PapelOS = (typeof PAPEL_OS)[keyof typeof PAPEL_OS];

/** Filtros das listas e das visões (Gantt, linha do tempo, Kanban e painel de prazos) */
export interface IOrdemDeServicoFiltro {
    clienteId?: number;
    projetoId?: number;
    /** Responsável ou revisor da OS. `papel` restringe a um dos dois */
    usuarioId?: string;
    papel?: PapelOS;
    /** Qualquer uma das situações */
    situacaoIds?: number[];
    /** Códigos de `CategoriaSituacao`, qualquer um deles */
    categorias?: string[];
    /** OS com pelo menos uma das tags */
    tagIds?: number[];
    /** Só OS fora da categoria Concluída, incluindo as sem situação */
    abertas?: boolean;
    /** Período (AAAA-MM-DD): OS cuja faixa início → prazo cruza o período. Sem início, conta só o dia do prazo */
    de?: string;
    ate?: string;
}

/**
 * Monta o `where` das OS ativas a partir dos filtros. Os critérios se somam (E);
 * dentro de uma lista (situações, categorias, tags), basta um valor (OU).
 */
export function filtroDaOS(filtros: IOrdemDeServicoFiltro): Prisma.OrdemDeServicoWhereInput {
    if (filtros.de && filtros.ate && filtros.de > filtros.ate) {
        throw new BadRequestException('O início do período não pode ser depois do fim.');
    }
    const criterios: Prisma.OrdemDeServicoWhereInput[] = [];
    if (filtros.usuarioId) {
        const usuarioId = filtros.usuarioId;
        if (filtros.papel === PAPEL_OS.RESPONSAVEL) criterios.push({ responsavelId: usuarioId });
        else if (filtros.papel === PAPEL_OS.REVISOR) criterios.push({ revisorId: usuarioId });
        else criterios.push({ OR: [{ responsavelId: usuarioId }, { revisorId: usuarioId }] });
    }
    if (filtros.situacaoIds?.length) criterios.push({ situacaoId: { in: filtros.situacaoIds } });
    if (filtros.categorias?.length) criterios.push({ situacao: { categoria: { codigo: { in: filtros.categorias } } } });
    if (filtros.tagIds?.length) criterios.push({ tags: { some: { tagId: { in: filtros.tagIds }, tag: { ativo: true } } } });
    if (filtros.abertas) {
        criterios.push({ OR: [{ situacaoId: null }, { situacao: { categoria: { codigo: { not: CATEGORIA_SITUACAO.CONCLUIDA } } } }] });
    }
    if (filtros.de) criterios.push({ dataPrazo: { gte: new Date(filtros.de) } });
    if (filtros.ate) {
        const ate = new Date(filtros.ate);
        criterios.push({ OR: [{ dataInicio: { lte: ate } }, { dataInicio: null, dataPrazo: { lte: ate } }] });
    }
    return {
        ativo: true,
        ...(filtros.clienteId && { clienteId: filtros.clienteId }),
        ...(filtros.projetoId && { projetoId: filtros.projetoId }),
        ...(criterios.length && { AND: criterios }),
    };
}

/** Documento já gravado pelo desktop na pasta do projeto, para ligar à OS (ADR 014) */
export class IDocumentoOS {
    @ApiProperty({ description: 'Descrição ou nome do documento', example: 'Planta baixa revisada' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    descricao!: string;

    @ApiProperty({
        description: 'Caminho gravado pelo desktop',
        example: String.raw`\\servidor\Clientes\42 - Maria\Servicos\12 - Reforma\OS57_SAIDA_1731000000000_planta.pdf`,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    localizado!: string;

    @ApiProperty({ description: 'Entrada (insumo), saída (entrega) ou revisão (só o revisor)', enum: Object.values(CATEGORIA_DOCUMENTO_OS), example: 'SAIDA' })
    @IsIn(Object.values(CATEGORIA_DOCUMENTO_OS))
    categoria!: CodigoCategoriaDocumento;
}

export class IDevolucaoDocumento {
    @ApiPropertyOptional({ description: 'O que o responsável precisa mudar no documento', example: 'Corrigir as cotas da cozinha.' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    observacao?: string;
}

export class ITagsOS {
    @ApiProperty({ description: 'IDs das tags ativas da OS. A lista substitui as tags atuais', example: [1, 3], type: [Number] })
    @IsArray()
    @IsInt({ each: true })
    tagIds!: number[];
}

export class ISituacaoOS {
    @ApiProperty({ description: 'ID da situação nova', example: 3 })
    @IsInt()
    situacaoId!: number;

    @ApiPropertyOptional({ description: 'Ressalva. Obrigatória ao devolver uma OS em revisão para Em andamento', example: 'Faltou a planta de cobertura.' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    ressalva?: string;
}

/** Projeto com o cliente e os imóveis do contrato, de onde a OS herda o cliente e o imóvel (ADR 016) */
export interface ProjetoDaOS {
    id: number;
    contrato: { clienteId: number; imoveis: { imovelId: number }[] };
}

/** Imóvel da OS de projeto: o da etapa da linha do tempo ou, se o contrato tem um só, esse. Senão, nenhum */
const imovelDoProjeto = (projeto: ProjetoDaOS, etapa?: { imovelId: number | null } | null) =>
    etapa?.imovelId ?? (projeto.contrato.imoveis.length === 1 ? projeto.contrato.imoveis[0].imovelId : null);

const USUARIO_RESUMO = { select: { id: true, username: true, email: true } } as const;
const SITUACAO_COM_CATEGORIA = { include: { categoria: true } } as const;

export const INCLUDE_OS = {
    cliente: CLIENTE_RESUMO,
    imovel: IMOVEL_RESUMO,
    projeto: { select: { id: true, titulo: true, contratoId: true } },
    responsavel: USUARIO_RESUMO,
    revisor: USUARIO_RESUMO,
    situacao: SITUACAO_COM_CATEGORIA,
    // Tag desativada some da OS; o vínculo fica e volta se a tag for reativada
    tags: { where: { tag: { ativo: true } }, include: { tag: true }, orderBy: { tag: { nome: 'asc' } } },
    servicos: { where: { ativo: true }, include: { tipoServico: true } },
    // Etapa da linha do tempo do projeto (ADR 013)
    linhaDoTempo: { select: { id: true, titulo: true, faseId: true, tipoServicoId: true, imovelId: true } },
} satisfies Prisma.OrdemDeServicoInclude;

const INCLUDE_OS_COMPLETA = {
    ...INCLUDE_OS,
    // Documentos com a categoria e quem anexou (ADR 014)
    documentos: { include: { documento: true, categoria: true, enviadoPor: USUARIO_RESUMO }, orderBy: { criadoEm: 'asc' } },
    historicoSituacao: {
        include: { usuario: USUARIO_RESUMO, situacaoAnterior: true, situacaoNova: true },
        orderBy: { id: 'desc' },
    },
} satisfies Prisma.OrdemDeServicoInclude;

const SITUACAO_PELA_ROTA = 'A situação muda pela rota PUT /os/:id/situacao, que aplica a regra do revisor.';

/** Quantas OS de cada grupo o painel de prazos devolve. O total vem à parte */
export const LIMITE_PAINEL = 20;
const DIA_EM_MS = 86_400_000;
/** "Próximos dias" do painel: de amanhã até hoje + 7 */
export const DIAS_PROXIMOS = 7;

@Injectable()
export class OrdemDeServicoService {
    constructor(private readonly prisma: PrismaService) { }

    async ordemDeServicoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IOrdemDeServicoFiltro = {}) {
        try {
            const where = filtroDaOS(filtros);
            const [total, ordensDeServico] = await Promise.all([
                this.prisma.ordemDeServico.count({ where }),
                this.prisma.ordemDeServico.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ dataPrazo: 'asc' }, { id: 'asc' }],
                    include: INCLUDE_OS,
                }),
            ]);
            return { total, pagina, tamanho, ordensDeServico };
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Painel de prazos das OS abertas (fora da categoria Concluída): atrasadas, vencendo hoje e nos próximos 7 dias,
     * com as primeiras OS de cada grupo, e o total das OS por categoria. O período e `abertas` não se aplicam.
     * O atraso é só calculado pela data: o sistema não muda a situação (regra 6).
     */
    async ordemDeServicoBuscarPrazos(filtros: IOrdemDeServicoFiltro = {}) {
        try {
            const hoje = hojeNoEscritorio();
            const limiteProximos = new Date(hoje.getTime() + DIAS_PROXIMOS * DIA_EM_MS);
            const base = filtroDaOS({ ...filtros, abertas: false, de: undefined, ate: undefined });
            const abertas = filtroDaOS({ ...filtros, abertas: true, de: undefined, ate: undefined });

            const grupo = async (dataPrazo: Prisma.DateTimeFilter) => {
                const where: Prisma.OrdemDeServicoWhereInput = { AND: [abertas, { dataPrazo }] };
                const [total, ordens] = await Promise.all([
                    this.prisma.ordemDeServico.count({ where }),
                    this.prisma.ordemDeServico.findMany({
                        where,
                        take: LIMITE_PAINEL,
                        orderBy: [{ dataPrazo: 'asc' }, { id: 'asc' }],
                        include: INCLUDE_OS,
                    }),
                ]);
                return { total, ordens };
            };

            const [atrasadas, venceHoje, proximosDias, porSituacao, categorias] = await Promise.all([
                grupo({ lt: hoje }),
                grupo({ equals: hoje }),
                grupo({ gt: hoje, lte: limiteProximos }),
                this.prisma.ordemDeServico.groupBy({ by: ['situacaoId'], where: base, _count: { _all: true } }),
                this.prisma.categoriaSituacao.findMany({
                    orderBy: { id: 'asc' },
                    include: { situacoes: { select: { id: true } } },
                }),
            ]);

            const totalDaSituacao = new Map(porSituacao.map(linha => [linha.situacaoId, linha._count._all] as const));
            const porCategoria = categorias.map(categoria => ({
                codigo: categoria.codigo,
                nome: categoria.nome,
                total: categoria.situacoes.reduce((soma, situacao) => soma + (totalDaSituacao.get(situacao.id) ?? 0), 0),
            }));
            const semSituacao = totalDaSituacao.get(null) ?? 0;

            return {
                hoje: hoje.toISOString().slice(0, 10),
                diasProximos: DIAS_PROXIMOS,
                atrasadas,
                venceHoje,
                proximosDias,
                porCategoria,
                semSituacao,
            };
        } catch (erro) {
            throw erro;
        }
    }

    /** OS com documentos e histórico de situação */
    async ordemDeServicoBuscarPorId(id: number, client: Prisma.TransactionClient = this.prisma) {
        try {
            const os = await client.ordemDeServico.findUnique({ where: { id }, include: INCLUDE_OS_COMPLETA });
            if (!os) {
                throw new NotFoundException(`Ordem de Serviço com ID ${id} não encontrada.`);
            }
            return os;
        } catch (erro) {
            throw erro;
        }
    }

    /** `usuarioId`: o usuário logado. Só o ADMIN cria a OS já com a trava de documento */
    async ordemDeServicoCadastrar(data: IOrdemDeServico, usuarioId?: string) {
        try {
            if (data.exigeDocumento) await this.exigirAdmin(usuarioId);
            const projeto = await this.buscarProjeto(this.prisma, data.projetoId);
            return await this.prisma.$transaction(async (tx) => {
                const id = await this.ordemDeServicoCriarNoProjeto(tx, projeto, data);
                return this.ordemDeServicoBuscarPorId(id, tx);
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Cria a OS no projeto, opcionalmente numa etapa da linha do tempo (ADR 013).
     * Cliente e imóvel vêm do contrato. A situação inicial não pode ser da categoria Concluída (regra 7).
     */
    async ordemDeServicoCriarNoProjeto(
        tx: Prisma.TransactionClient,
        projeto: ProjetoDaOS,
        data: Omit<IOrdemDeServico, 'projetoId' | 'clienteId' | 'imovelId'>,
    ): Promise<number> {
        try {
            await this.validarUsuarios(tx, data);
            this.validarDatas(data.dataInicio, data.dataPrazo);
            if (data.situacaoId) {
                const situacao = await this.buscarSituacao(tx, data.situacaoId);
                if (situacao.categoria.codigo === CATEGORIA_SITUACAO.CONCLUIDA) {
                    throw new BadRequestException('A OS não nasce concluída: só o revisor conclui, a partir da revisão.');
                }
            }
            const servicos = data.servicos ?? [];
            this.validarServicosDuplicados(servicos);
            await this.validarTiposServico(tx, servicos);
            const etapa = data.linhaDoTempoId ? await this.validarEtapaDoProjeto(tx, projeto.id, data.linhaDoTempoId) : null;

            const os = await tx.ordemDeServico.create({
                data: {
                    projetoId: projeto.id,
                    clienteId: projeto.contrato.clienteId,
                    imovelId: imovelDoProjeto(projeto, etapa),
                    responsavelId: data.responsavelId,
                    revisorId: data.revisorId,
                    situacaoId: data.situacaoId ?? null,
                    linhaDoTempoId: data.linhaDoTempoId ?? null,
                    exigeDocumento: data.exigeDocumento ?? false,
                    titulo: data.titulo,
                    descricao: data.descricao,
                    ativo: data.ativo ?? true,
                    dataInicio: paraData(data.dataInicio),
                    dataPrazo: new Date(data.dataPrazo),
                    dataRecebido: paraData(data.dataRecebido),
                    dataFinalizacao: paraData(data.dataFinalizacao),
                    servicos: {
                        create: servicos.map(s => ({ tipoServicoId: s.tipoServicoId, observacao: s.observacao })),
                    },
                },
                select: { id: true },
            });
            return os.id;
        } catch (erro) {
            throw erro;
        }
    }

    /** `usuarioId`: o usuário logado. Só o ADMIN muda a trava de documento */
    async ordemDeServicoAtualizar(id: number, data: IOrdemDeServicoParcial, usuarioId?: string) {
        try {
            return await this.prisma.$transaction(async (tx) => {
                const atual = await this.ordemDeServicoBuscarPorId(id, tx);
                const mudaTrava = data.exigeDocumento !== undefined && data.exigeDocumento !== atual.exigeDocumento;
                if (mudaTrava) await this.exigirAdmin(usuarioId, tx);

                if (data.situacaoId !== undefined && data.situacaoId !== atual.situacaoId) {
                    throw new BadRequestException(SITUACAO_PELA_ROTA);
                }

                // OS antiga pode entrar num projeto; OS de projeto não muda de projeto
                let vinculo: { projetoId?: number; clienteId?: number; imovelId?: number | null } = {};
                if (atual.projetoId) {
                    const mudaProjeto = data.projetoId !== undefined && data.projetoId !== atual.projetoId;
                    const mudaCliente = data.clienteId !== undefined && data.clienteId !== atual.clienteId;
                    const mudaImovel = data.imovelId !== undefined && data.imovelId !== atual.imovelId;
                    if (mudaProjeto || mudaCliente || mudaImovel) {
                        throw new BadRequestException('Na OS de projeto, projeto, cliente e imóvel vêm do contrato e não mudam.');
                    }
                } else if (data.projetoId !== undefined) {
                    const projeto = await this.buscarProjeto(tx, data.projetoId);
                    vinculo = { projetoId: projeto.id, clienteId: projeto.contrato.clienteId, imovelId: imovelDoProjeto(projeto) };
                } else {
                    const clienteId = data.clienteId ?? atual.clienteId;
                    // Trocar o cliente sem informar o imóvel desvincula o imóvel do cliente anterior
                    const imovelId = data.imovelId !== undefined ? data.imovelId : clienteId !== atual.clienteId ? null : undefined;
                    await this.validarClienteImovel(tx, data.clienteId, imovelId, clienteId);
                    vinculo = { ...(data.clienteId && { clienteId: data.clienteId }), ...(imovelId !== undefined && { imovelId }) };
                }

                // Só confere quem muda: OS antiga com responsável já desativado continua editável
                await this.validarUsuarios(tx, {
                    responsavelId: data.responsavelId !== atual.responsavelId ? data.responsavelId : undefined,
                    revisorId: data.revisorId !== atual.revisorId ? data.revisorId : undefined,
                });
                const dataInicio = data.dataInicio !== undefined ? data.dataInicio : atual.dataInicio?.toISOString();
                this.validarDatas(dataInicio, data.dataPrazo ?? atual.dataPrazo.toISOString());

                if (data.servicos !== undefined) {
                    await this.sincronizarServicos(tx, id, data.servicos);
                }
                const projetoDaOs = vinculo.projetoId ?? atual.projetoId;
                if (data.linhaDoTempoId) {
                    if (!projetoDaOs) {
                        throw new BadRequestException('Só a OS de projeto fica numa etapa da linha do tempo.');
                    }
                    const etapa = await this.validarEtapaDoProjeto(tx, projetoDaOs, data.linhaDoTempoId);
                    // A OS segue o imóvel da etapa nova (ADR 016)
                    if (etapa.imovelId) vinculo = { ...vinculo, imovelId: etapa.imovelId };
                }

                await tx.ordemDeServico.update({
                    where: { id },
                    data: {
                        ...vinculo,
                        ...(data.responsavelId && { responsavelId: data.responsavelId }),
                        ...(data.revisorId && { revisorId: data.revisorId }),
                        ...(data.titulo && { titulo: data.titulo }),
                        ...(data.descricao !== undefined && { descricao: data.descricao }),
                        ...(data.ativo !== undefined && { ativo: data.ativo }),
                        ...(data.linhaDoTempoId !== undefined && { linhaDoTempoId: data.linhaDoTempoId }),
                        ...(mudaTrava && { exigeDocumento: data.exigeDocumento }),
                        ...(data.dataPrazo && { dataPrazo: new Date(data.dataPrazo) }),
                        ...(data.dataInicio !== undefined && { dataInicio: paraData(data.dataInicio) }),
                        ...(data.dataRecebido !== undefined && { dataRecebido: paraData(data.dataRecebido) }),
                        ...(data.dataFinalizacao !== undefined && { dataFinalizacao: paraData(data.dataFinalizacao) }),
                    },
                });

                return this.ordemDeServicoBuscarPorId(id, tx);
            });
        } catch (erro) {
            throw erro;
        }
    }

    async ordemDeServicoDeletar(id: number) {
        try {
            await this.ordemDeServicoBuscarPorId(id);
            await this.prisma.ordemDeServico.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Muda a situação da OS (regras 6 e 7) e registra no histórico.
     * - Responsável, revisor ou quem tem Editar em OS pode mudar.
     * - Só o revisor conclui, e só a partir de uma situação Em revisão. Só ele reabre uma OS concluída.
     * - Devolver de Em revisão para Em andamento exige ressalva.
     * - Ao concluir, grava a data de finalização. Ao reabrir, limpa.
     */
    async ordemDeServicoAlterarSituacao(id: number, data: ISituacaoOS, usuarioId: string) {
        try {
            const os = await this.ordemDeServicoBuscarPorId(id);
            await this.exigirParticipacao(os, usuarioId);
            if (data.situacaoId === os.situacaoId) {
                throw new ConflictException('A OS já está nesta situação.');
            }
            const destino = await this.buscarSituacao(this.prisma, data.situacaoId);
            const de = os.situacao?.categoria.codigo ?? null;
            const para = destino.categoria.codigo;
            const revisor = os.revisorId === usuarioId;
            const ressalva = data.ressalva?.trim() || null;

            if (para === CATEGORIA_SITUACAO.CONCLUIDA) {
                if (!revisor) throw new ForbiddenException('Só o revisor da OS pode concluí-la.');
                if (de !== CATEGORIA_SITUACAO.EM_REVISAO && de !== CATEGORIA_SITUACAO.CONCLUIDA) {
                    throw new ConflictException('A OS precisa estar em revisão para ser concluída.');
                }
                // Trava definida pelo ADMIN (ADR 014): vale qualquer documento anexado
                if (os.exigeDocumento && os.documentos.length === 0) {
                    throw new ConflictException('Esta OS só pode ser concluída com algum documento anexado.');
                }
            }
            if (de === CATEGORIA_SITUACAO.CONCLUIDA && para !== CATEGORIA_SITUACAO.CONCLUIDA && !revisor) {
                throw new ForbiddenException('Só o revisor da OS pode reabri-la.');
            }
            if (de === CATEGORIA_SITUACAO.EM_REVISAO && para === CATEGORIA_SITUACAO.EM_ANDAMENTO && !ressalva) {
                throw new BadRequestException('Escreva a ressalva ao devolver a OS para Em andamento.');
            }

            const concluindo = para === CATEGORIA_SITUACAO.CONCLUIDA && de !== CATEGORIA_SITUACAO.CONCLUIDA;
            const reabrindo = de === CATEGORIA_SITUACAO.CONCLUIDA && para !== CATEGORIA_SITUACAO.CONCLUIDA;

            return await this.prisma.$transaction(async (tx) => {
                await tx.ordemDeServico.update({
                    where: { id },
                    data: {
                        situacaoId: destino.id,
                        ...(concluindo && !os.dataFinalizacao && { dataFinalizacao: hojeNoEscritorio() }),
                        ...(reabrindo && { dataFinalizacao: null }),
                    },
                });
                await tx.historicoSituacaoOS.create({
                    data: {
                        ordemDeServicoId: id,
                        situacaoAnteriorId: os.situacaoId,
                        situacaoNovaId: destino.id,
                        usuarioId,
                        ressalva,
                    },
                });
                return this.ordemDeServicoBuscarPorId(id, tx);
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Substitui as tags da OS pela lista enviada. Responsável, revisor ou quem tem Editar em OS.
     * Os vínculos com tags desativadas não são tocados: voltam a aparecer se a tag for reativada.
     */
    async ordemDeServicoAlterarTags(id: number, data: ITagsOS, usuarioId: string) {
        try {
            const os = await this.ordemDeServicoBuscarPorId(id);
            await this.exigirParticipacao(os, usuarioId);
            const tagIds = [...new Set(data.tagIds)];
            if (tagIds.length) {
                const encontradas = await this.prisma.tag.findMany({ where: { id: { in: tagIds }, ativo: true }, select: { id: true } });
                const encontradasIds = new Set(encontradas.map(tag => tag.id));
                const ausentes = tagIds.filter(tagId => !encontradasIds.has(tagId));
                if (ausentes.length) {
                    throw new NotFoundException(`Tag(s) não encontrada(s) ou inativa(s): ${ausentes.join(', ')}.`);
                }
            }

            return await this.prisma.$transaction(async (tx) => {
                await tx.oSTag.deleteMany({ where: { osId: id, tagId: { notIn: tagIds }, tag: { ativo: true } } });
                const atuais = await tx.oSTag.findMany({ where: { osId: id }, select: { tagId: true } });
                const jaNaOs = new Set(atuais.map(vinculo => vinculo.tagId));
                const novas = tagIds.filter(tagId => !jaNaOs.has(tagId));
                if (novas.length) {
                    await tx.oSTag.createMany({ data: novas.map(tagId => ({ osId: id, tagId })) });
                }
                return this.ordemDeServicoBuscarPorId(id, tx);
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Regra por registro: responsável ou revisor da OS, ou cargo com Editar em OS. */
    /**
     * Liga à OS um documento que o desktop já gravou na pasta do projeto (ADR 014).
     * Entrada e saída: quem cria documentos. Revisão: só o revisor da OS.
     */
    async ordemDeServicoCadastrarDocumento(id: number, data: IDocumentoOS, usuarioId: string) {
        try {
            const os = await this.ordemDeServicoBuscarPorId(id);
            if (!os.ativo) throw new ConflictException('A OS está desativada.');
            if (data.categoria === CATEGORIA_DOCUMENTO_OS.REVISAO && os.revisorId !== usuarioId) {
                throw new ForbiddenException('Só o revisor da OS anexa documentos de revisão.');
            }
            const categoria = await this.buscarCategoriaDocumento(data.categoria);
            return await this.prisma.$transaction(async (tx) => {
                const documento = await tx.documento.create({
                    data: { descricao: data.descricao.trim(), localizado: data.localizado },
                    select: { id: true },
                });
                await tx.documentoOS.create({
                    data: { ordemDeServicoId: id, documentoId: documento.id, categoriaId: categoria.id, enviadoPorId: usuarioId },
                });
                return this.ordemDeServicoBuscarPorId(id, tx);
            });
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * O revisor devolve um documento da OS como revisão, com a observação do que mudar (ADR 014).
     * O mesmo documento passa à categoria Revisão; o responsável anexa a versão nova.
     */
    async ordemDeServicoDevolverDocumento(id: number, documentoId: number, data: IDevolucaoDocumento, usuarioId: string) {
        try {
            const os = await this.ordemDeServicoBuscarPorId(id);
            if (os.revisorId !== usuarioId) {
                throw new ForbiddenException('Só o revisor da OS devolve documentos como revisão.');
            }
            const vinculo = os.documentos.find(d => d.documentoId === documentoId);
            if (!vinculo) {
                throw new NotFoundException(`Documento ${documentoId} não encontrado na OS ${id}.`);
            }
            if (vinculo.categoria.codigo === CATEGORIA_DOCUMENTO_OS.REVISAO) {
                throw new ConflictException('O documento já está em revisão.');
            }
            const revisao = await this.buscarCategoriaDocumento(CATEGORIA_DOCUMENTO_OS.REVISAO);
            await this.prisma.documentoOS.update({
                where: { ordemDeServicoId_documentoId: { ordemDeServicoId: id, documentoId } },
                data: { categoriaId: revisao.id, observacao: data.observacao?.trim() || null },
            });
            return await this.ordemDeServicoBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    private async buscarCategoriaDocumento(codigo: CodigoCategoriaDocumento) {
        const categoria = await this.prisma.categoriaDocumentoOS.findUnique({ where: { codigo } });
        if (!categoria) {
            throw new NotFoundException(`Categoria de documento ${codigo} não encontrada. Rode o seed.`);
        }
        return categoria;
    }

    /** Só o cargo ADMIN, ativo, define a trava de documento da OS */
    private async exigirAdmin(usuarioId: string | undefined, client: Prisma.TransactionClient = this.prisma) {
        const usuario = usuarioId
            ? await client.usuario.findUnique({ where: { id: usuarioId }, select: { ativo: true, cargo: { select: { nome: true } } } })
            : null;
        if (!usuario?.ativo || usuario.cargo?.nome !== CARGO_ADMIN) {
            throw new ForbiddenException('Só o ADMIN define se a OS exige documento para ser concluída.');
        }
    }

    private async exigirParticipacao(os: { responsavelId: string; revisorId: string }, usuarioId: string) {
        if (os.responsavelId === usuarioId || os.revisorId === usuarioId) return;
        if (await cargoPermite(this.prisma, usuarioId, ENTIDADE.OS, 'editar')) return;
        throw new ForbiddenException('Só o responsável, o revisor ou quem pode editar OS altera esta OS.');
    }

    private async buscarProjeto(client: Prisma.TransactionClient, projetoId: number): Promise<ProjetoDaOS> {
        const projeto = await client.projeto.findFirst({
            where: { id: projetoId, ativo: true },
            select: { id: true, contrato: { select: { clienteId: true, imoveis: { orderBy: { ordem: 'asc' }, select: { imovelId: true } } } } },
        });
        if (!projeto) {
            throw new NotFoundException(`Projeto com ID ${projetoId} não encontrado.`);
        }
        return projeto;
    }

    private async buscarSituacao(client: Prisma.TransactionClient, situacaoId: number) {
        const situacao = await client.situacao.findFirst({ where: { id: situacaoId, ativo: true }, include: { categoria: true } });
        if (!situacao) {
            throw new NotFoundException(`Situação com ID ${situacaoId} não encontrada ou inativa.`);
        }
        return situacao;
    }

    /** A etapa da linha do tempo precisa ser do mesmo projeto da OS e estar ativa (ADR 013). Devolve o imóvel dela */
    private async validarEtapaDoProjeto(tx: Prisma.TransactionClient, projetoId: number, linhaDoTempoId: number) {
        const etapa = await tx.linhaDoTempo.findFirst({ where: { id: linhaDoTempoId, ativo: true }, select: { projetoId: true, imovelId: true } });
        if (!etapa) {
            throw new NotFoundException(`Etapa ${linhaDoTempoId} não encontrada na linha do tempo.`);
        }
        if (etapa.projetoId !== projetoId) {
            throw new BadRequestException('A etapa é de outro projeto.');
        }
        return etapa;
    }

    /** Só para OS antiga, sem projeto: cliente ativo e imóvel vinculado ao próprio cliente (ADR 011). */
    private async validarClienteImovel(
        tx: Prisma.TransactionClient, clienteInformado: number | undefined, imovelId: number | null | undefined, clienteId: number,
    ) {
        if (clienteInformado) {
            const cliente = await tx.cliente.findUnique({ where: { id: clienteInformado } });
            if (!cliente || !cliente.ativo) {
                throw new NotFoundException(`Cliente com ID ${clienteInformado} não encontrado ou inativo.`);
            }
        }
        if (imovelId) {
            await validarImovelDoCliente(tx, imovelId, clienteId);
        }
    }

    private async validarUsuarios(tx: Prisma.TransactionClient, data: { responsavelId?: string; revisorId?: string }) {
        for (const [campo, usuarioId] of [['responsável', data.responsavelId], ['revisor', data.revisorId]] as const) {
            if (!usuarioId) continue;
            const usuario = await tx.usuario.findUnique({ where: { id: usuarioId }, select: { ativo: true } });
            if (!usuario?.ativo) {
                throw new NotFoundException(`Usuário ${campo} com ID ${usuarioId} não encontrado ou desativado.`);
            }
        }
    }

    /** Datas manuais (regra 5): só confere que o início não vem depois do prazo. */
    private validarDatas(dataInicio: string | null | undefined, dataPrazo: string | undefined) {
        if (dataInicio && dataPrazo && dataInicio.slice(0, 10) > dataPrazo.slice(0, 10)) {
            throw new BadRequestException('A data de início não pode ser depois do prazo.');
        }
    }

    private validarServicosDuplicados(servicos: IServicoOS[]) {
        const tipos = servicos.map(s => s.tipoServicoId);
        const repetidos = tipos.filter((tipo, i) => tipos.indexOf(tipo) !== i);
        if (repetidos.length) {
            throw new ConflictException(`Tipo de serviço repetido na Ordem de Serviço: ${[...new Set(repetidos)].join(', ')}.`);
        }
    }

    private async validarTiposServico(tx: Prisma.TransactionClient, servicos: IServicoOS[]) {
        const ids = [...new Set(servicos.map(s => s.tipoServicoId))];
        if (!ids.length) return;

        const encontrados = await tx.tipoServico.findMany({ where: { id: { in: ids }, ativo: true }, select: { id: true } });
        const encontradosIds = new Set(encontrados.map(t => t.id));
        const ausentes = ids.filter(tipoId => !encontradosIds.has(tipoId));
        if (ausentes.length) {
            throw new NotFoundException(`Tipo(s) de serviço não encontrado(s) ou inativo(s): ${ausentes.join(', ')}.`);
        }
    }

    /**
     * Substitui os serviços ativos da OS pela lista enviada:
     * itens com `id` são atualizados, sem `id` são criados e os ausentes são desativados.
     */
    private async sincronizarServicos(tx: Prisma.TransactionClient, ordemDeServicoId: number, servicos: IServicoOS[]) {
        this.validarServicosDuplicados(servicos);
        await this.validarTiposServico(tx, servicos);

        const atuais = await tx.servico.findMany({ where: { ordemDeServicoId, ativo: true }, select: { id: true } });
        const idsAtuais = new Set(atuais.map(s => s.id));

        const mantidos = servicos.filter((s): s is IServicoOS & { id: number } => Boolean(s.id));
        const invalidos = mantidos.filter(s => !idsAtuais.has(s.id)).map(s => s.id);
        if (invalidos.length) {
            throw new NotFoundException(`Serviço(s) ${invalidos.join(', ')} não pertence(m) a esta Ordem de Serviço.`);
        }

        await tx.servico.updateMany({
            where: { ordemDeServicoId, ativo: true, id: { notIn: mantidos.map(s => s.id) } },
            data: { ativo: false },
        });

        for (const s of mantidos) {
            await tx.servico.update({
                where: { id: s.id },
                data: { tipoServicoId: s.tipoServicoId, observacao: s.observacao ?? null },
            });
        }

        const novos = servicos.filter(s => !s.id);
        if (novos.length) {
            await tx.servico.createMany({
                data: novos.map(s => ({ ordemDeServicoId, tipoServicoId: s.tipoServicoId, observacao: s.observacao })),
            });
        }
    }
}

const paraData = (valor: string | null | undefined) => (valor ? new Date(valor) : null);
