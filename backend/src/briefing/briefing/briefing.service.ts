import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { Allow, IsArray, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { cargoPermite, ENTIDADE } from '../../auth/permissao.guard.js';
import { CLIENTE_RESUMO } from '../../pessoas/cliente/cliente.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CampoNormalizado, CodigoTipoCampo, TIPO_CAMPO } from '../campos.js';
import { gravarCampos } from '../modeloBriefing/modeloBriefing.service.js';
import {
    CampoDoBriefing,
    enderecoCompleto,
    imoveisDoBriefing,
    NomesDoCatalogo,
    normalizarValor,
    opcoesDe,
    pendencias,
    relatorioDoBriefing,
    valoresDeMesclagem,
} from '../respostas.js';

export class IBriefing {
    @ApiProperty({ description: 'Modelo de onde vêm os campos. Os campos são copiados e ficam independentes do modelo', example: 1 })
    @IsInt()
    modeloBriefingId!: number;

    @ApiPropertyOptional({ description: 'Cliente do briefing. Informe o cliente ou o lead', example: 3, nullable: true })
    @IsOptional()
    @IsInt()
    clienteId?: number | null;

    @ApiPropertyOptional({ description: 'Lead do briefing, que ainda não é cliente. Na conversão, o briefing passa ao cliente', example: 2, nullable: true })
    @IsOptional()
    @IsInt()
    leadId?: number | null;

    @ApiProperty({ description: 'Título do briefing', example: 'Casas do condomínio Vale Verde' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiProperty({ description: 'Dia da conversa com o cliente', example: '2026-11-19' })
    @IsDateString()
    data!: string;
}

/** O modelo não muda depois da criação: os campos já foram copiados */
export class IBriefingParcial extends PartialType(OmitType(IBriefing, ['modeloBriefingId'] as const)) { }

export class IRespostaBriefing {
    @ApiProperty({ description: 'ID do campo do briefing', example: 12 })
    @IsInt()
    campoId!: number;

    @ApiProperty({ description: '0 fora de grupo; 1, 2... na repetição do grupo. No próprio grupo, 0', example: 0 })
    @IsInt()
    @Min(0)
    instancia!: number;

    @ApiProperty({
        description: 'Resposta no formato do tipo do campo: texto, número, "AAAA-MM-DD", true/false, opção, ' +
            'lista de { opcao, quantidade }, endereço { cep, estado, cidade, bairro, logradouro, numero, complemento }, ' +
            'ID do tipo de imóvel, lista de IDs de tipos de serviço ou, no grupo, a quantidade de repetições. Vazio apaga a resposta',
        example: 3,
    })
    @Allow()
    valor!: unknown;
}

export class IRespostasBriefing {
    @ApiProperty({ description: 'Todas as respostas do formulário. As que não vierem são apagadas', type: [IRespostaBriefing] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IRespostaBriefing)
    respostas!: IRespostaBriefing[];
}

export class IArquivoBriefing {
    @ApiProperty({
        description: 'Caminho do PDF do relatório gravado pelo desktop na pasta do cliente',
        example: String.raw`\\servidor\Clientes\42 - Maria\Briefings\Briefing 7.pdf`,
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    localizado!: string;
}

export interface IBriefingFiltro {
    clienteId?: number;
    leadId?: number;
    /** Parte do título, do nome do cliente ou do lead */
    busca?: string;
    /** AAAA-MM-DD */
    dataInicio?: string;
    dataFim?: string;
}

const diaDaColuna = (data: string) => new Date(`${data.slice(0, 10)}T00:00:00.000Z`);

const TIPO_CAMPO_INCLUDE = { select: { id: true, codigo: true, nome: true } } as const;

const CAMPOS_EM_ARVORE = {
    where: { paiId: null },
    orderBy: { ordem: 'asc' },
    include: { tipoCampo: TIPO_CAMPO_INCLUDE, filhos: { orderBy: { ordem: 'asc' }, include: { tipoCampo: TIPO_CAMPO_INCLUDE } } },
} satisfies Prisma.Briefing$camposArgs;

const LEAD_RESUMO = { select: { id: true, nome: true, email: true, celular: true, clienteId: true } } as const;

const INCLUDE_LISTA = {
    modelo: { select: { id: true, titulo: true } },
    cliente: CLIENTE_RESUMO,
    lead: LEAD_RESUMO,
    criadoPor: { select: { id: true, username: true } },
    contratos: { where: { ativo: true }, select: { id: true, titulo: true } },
} satisfies Prisma.BriefingInclude;

const INCLUDE_BRIEFING = {
    ...INCLUDE_LISTA,
    documento: { select: { id: true, descricao: true, localizado: true } },
    campos: CAMPOS_EM_ARVORE,
    respostas: { orderBy: [{ campoId: 'asc' }, { instancia: 'asc' }], select: { id: true, campoId: true, instancia: true, valor: true, imovelId: true } },
} satisfies Prisma.BriefingInclude;

type BriefingCompleto = Prisma.BriefingGetPayload<{ include: typeof INCLUDE_BRIEFING }>;

/** Campos do grupo junto com os de primeiro nível, numa lista só */
const camposDe = (briefing: { campos: (CampoDoBriefing & { filhos: CampoDoBriefing[] })[] }): CampoDoBriefing[] =>
    briefing.campos.flatMap(({ filhos, ...campo }) => [campo, ...filhos]);

/** Nome que aparece no relatório: pessoa física ou primeira empresa do cliente, ou o lead */
function nomeDe(briefing: Pick<BriefingCompleto, 'cliente' | 'lead'>) {
    const cliente = briefing.cliente;
    return cliente?.pf?.nome ?? cliente?.pessoasJuridicas[0]?.pj.razaoSocial ?? briefing.lead?.nome ?? '';
}

/** Nomes do catálogo para mostrar tipo de imóvel e tipos de serviço nas respostas */
export async function nomesDoCatalogo(client: Prisma.TransactionClient): Promise<NomesDoCatalogo> {
    const [tiposImovel, tiposServico] = await Promise.all([
        client.tipoImovel.findMany({ select: { id: true, nome: true } }),
        client.tipoServico.findMany({ select: { id: true, titulo: true } }),
    ]);
    return {
        tiposImovel: new Map(tiposImovel.map(t => [t.id, t.nome])),
        tiposServico: new Map(tiposServico.map(t => [t.id, t.titulo])),
    };
}

/** Campos {{briefing.chave}} do contrato que nasceu do briefing (ADR 016). Sem briefing, nenhum */
export async function valoresDoBriefingParaContrato(client: Prisma.TransactionClient, briefingId: number | null): Promise<Record<string, string>> {
    if (!briefingId) return {};
    const briefing = await client.briefing.findUnique({
        where: { id: briefingId },
        include: { campos: { include: { tipoCampo: true } }, respostas: true },
    });
    if (!briefing) return {};
    return valoresDeMesclagem(briefing.campos, briefing.respostas, await nomesDoCatalogo(client));
}

@Injectable()
export class BriefingService {
    constructor(private readonly prisma: PrismaService) { }

    async briefingBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IBriefingFiltro = {}) {
        try {
            const busca = filtros.busca?.trim();
            const where: Prisma.BriefingWhereInput = {
                ativo: true,
                ...(filtros.clienteId && { clienteId: filtros.clienteId }),
                ...(filtros.leadId && { leadId: filtros.leadId }),
                ...((filtros.dataInicio || filtros.dataFim) && {
                    data: {
                        ...(filtros.dataInicio && { gte: diaDaColuna(filtros.dataInicio) }),
                        ...(filtros.dataFim && { lte: diaDaColuna(filtros.dataFim) }),
                    },
                }),
                ...(busca && {
                    OR: [
                        { titulo: { contains: busca } },
                        { lead: { nome: { contains: busca } } },
                        { cliente: { pf: { nome: { contains: busca } } } },
                        { cliente: { pessoasJuridicas: { some: { pj: { razaoSocial: { contains: busca } } } } } },
                    ],
                }),
            };
            const [total, briefings] = await Promise.all([
                this.prisma.briefing.count({ where }),
                this.prisma.briefing.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ data: 'desc' }, { id: 'desc' }],
                    include: INCLUDE_LISTA,
                }),
            ]);
            return { total, pagina, tamanho, briefings };
        } catch (erro) {
            throw erro;
        }
    }

    /** Briefing com os campos em árvore, as respostas e os obrigatórios ainda sem resposta (`pendencias`) */
    async briefingBuscarPorId(id: number) {
        try {
            const briefing = await this.buscar(this.prisma, id);
            return { ...briefing, pendencias: pendencias(camposDe(briefing), briefing.respostas) };
        } catch (erro) {
            throw erro;
        }
    }

    /** Cria o briefing com a cópia dos campos do modelo. Lead já convertido leva o briefing ao cliente dele. */
    async briefingCadastrar(data: IBriefing, usuarioId: string) {
        try {
            const vinculo = await this.validarVinculo(data.clienteId, data.leadId);
            const modelo = await this.prisma.modeloBriefing.findFirst({
                where: { id: data.modeloBriefingId, ativo: true },
                include: { campos: CAMPOS_EM_ARVORE },
            });
            if (!modelo) {
                throw new NotFoundException(`Modelo de briefing com ID ${data.modeloBriefingId} não encontrado.`);
            }
            const tipos = new Map(modelo.campos.flatMap(c => [c, ...c.filhos]).map(c => [c.tipoCampo.codigo, c.tipoCampo.id]));
            const copiar = (campo: (typeof modelo.campos)[number] | (typeof modelo.campos)[number]['filhos'][number]): CampoNormalizado => ({
                tipo: campo.tipoCampo.codigo as CodigoTipoCampo,
                rotulo: campo.rotulo,
                chave: campo.chave,
                ajuda: campo.ajuda,
                obrigatorio: campo.obrigatorio,
                comQuantidade: campo.comQuantidade,
                opcoes: opcoesDe(campo).length ? opcoesDe(campo) : null,
                campos: 'filhos' in campo ? campo.filhos.map(copiar) : [],
            });

            const id = await this.prisma.$transaction(async (tx) => {
                const criado = await tx.briefing.create({
                    data: {
                        modeloBriefingId: modelo.id,
                        ...vinculo,
                        titulo: data.titulo.trim(),
                        data: diaDaColuna(data.data),
                        criadoPorId: usuarioId,
                    },
                    select: { id: true },
                });
                await gravarCampos(tx, modelo.campos.map(copiar), tipos, { briefingId: criado.id });
                return criado.id;
            });
            return await this.briefingBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /** Título e data mudam sempre. Cliente e lead só mudam enquanto nenhum contrato nasceu do briefing. */
    async briefingAtualizar(id: number, data: IBriefingParcial) {
        try {
            const atual = await this.buscar(this.prisma, id);
            const mudaVinculo = (data.clienteId !== undefined && data.clienteId !== atual.clienteId)
                || (data.leadId !== undefined && data.leadId !== atual.leadId);
            let vinculo = {};
            if (mudaVinculo) {
                if (atual.contratos.length) {
                    throw new ConflictException('Já existe contrato feito com este briefing: o cliente não muda.');
                }
                vinculo = await this.validarVinculo(
                    data.clienteId !== undefined ? data.clienteId : atual.clienteId,
                    data.leadId !== undefined ? data.leadId : atual.leadId,
                );
            }
            await this.prisma.briefing.update({
                where: { id },
                data: {
                    ...vinculo,
                    ...(data.titulo !== undefined && { titulo: data.titulo.trim() }),
                    ...(data.data !== undefined && { data: diaDaColuna(data.data) }),
                },
            });
            return await this.briefingBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o briefing. Contratos feitos com ele continuam ligados a ele. */
    async briefingDeletar(id: number) {
        try {
            await this.buscar(this.prisma, id);
            await this.prisma.briefing.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Grava todas as respostas do formulário: as que não vierem, ou vierem vazias, são apagadas.
     * Obrigatórios sem resposta não impedem a gravação; aparecem em `pendencias`.
     * Mudar um endereço desfaz a ligação dele com o imóvel criado antes.
     */
    async briefingSalvarRespostas(id: number, data: IRespostasBriefing) {
        try {
            const briefing = await this.buscar(this.prisma, id);
            const campos = new Map(camposDe(briefing).map(c => [c.id, c]));

            const vistas = new Set<string>();
            const normalizadas = data.respostas.map(({ campoId, instancia, valor }) => {
                const campo = campos.get(campoId);
                if (!campo) throw new NotFoundException(`Campo ${campoId} não encontrado neste briefing.`);
                if (campo.paiId === null ? instancia !== 0 : instancia < 1) {
                    throw new BadRequestException(`Campo "${campo.rotulo}": repetição ${instancia} inválida.`);
                }
                const chave = `${campoId}:${instancia}`;
                if (vistas.has(chave)) throw new BadRequestException(`Campo "${campo.rotulo}" respondido duas vezes na mesma repetição.`);
                vistas.add(chave);
                return { campo, instancia, valor: normalizarValor(campo, valor) };
            }).filter(r => r.valor !== null);

            // As repetições de cada grupo vêm na resposta do próprio grupo
            const repeticoes = new Map(normalizadas.filter(r => r.campo.tipoCampo.codigo === TIPO_CAMPO.GRUPO).map(r => [r.campo.id, r.valor as number]));
            for (const r of normalizadas.filter(r => r.campo.paiId !== null)) {
                if (r.instancia > (repeticoes.get(r.campo.paiId as number) ?? 0)) {
                    const grupo = campos.get(r.campo.paiId as number);
                    throw new BadRequestException(`"${grupo?.rotulo} ${r.instancia}" não existe: ajuste a quantidade do grupo.`);
                }
            }
            await this.validarCatalogo(normalizadas);

            const existentes = new Map(briefing.respostas.map(r => [`${r.campoId}:${r.instancia}`, r]));
            await this.prisma.$transaction(async (tx) => {
                const manter = new Set<number>();
                for (const { campo, instancia, valor } of normalizadas) {
                    const atual = existentes.get(`${campo.id}:${instancia}`);
                    if (!atual) {
                        await tx.respostaBriefing.create({ data: { briefingId: id, campoId: campo.id, instancia, valor: valor as Prisma.InputJsonValue } });
                        continue;
                    }
                    manter.add(atual.id);
                    if (JSON.stringify(atual.valor) === JSON.stringify(valor)) continue;
                    await tx.respostaBriefing.update({
                        where: { id: atual.id },
                        // Endereço mudou: o imóvel ligado a ele deixa de valer
                        data: { valor: valor as Prisma.InputJsonValue, ...(campo.tipoCampo.codigo === TIPO_CAMPO.ENDERECO_IMOVEL && { imovelId: null }) },
                    });
                }
                const apagar = briefing.respostas.filter(r => !manter.has(r.id)).map(r => r.id);
                if (apagar.length) await tx.respostaBriefing.deleteMany({ where: { id: { in: apagar } } });
                // Toca o briefing para a lista mostrar a última alteração
                await tx.briefing.update({ where: { id }, data: { atualizadoEm: new Date() } });
            });
            return await this.briefingBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /** Relatório geral: as respostas em texto, na ordem do formulário, com cada repetição de grupo num bloco */
    async briefingBuscarRelatorio(id: number) {
        try {
            const briefing = await this.buscar(this.prisma, id);
            const campos = camposDe(briefing);
            return {
                id: briefing.id,
                titulo: briefing.titulo,
                data: briefing.data,
                modelo: briefing.modelo.titulo,
                clienteId: briefing.clienteId,
                nome: nomeDe(briefing),
                blocos: relatorioDoBriefing(campos, briefing.respostas, await nomesDoCatalogo(this.prisma)),
                pendencias: pendencias(campos, briefing.respostas),
            };
        } catch (erro) {
            throw erro;
        }
    }

    /** Guarda o caminho do PDF do relatório, gravado na pasta do cliente. Gerar de novo substitui o caminho. */
    async briefingRegistrarPdf(id: number, data: IArquivoBriefing) {
        try {
            const briefing = await this.buscar(this.prisma, id);
            const clienteId = this.exigirCliente(briefing);
            await this.prisma.$transaction(async (tx) => {
                if (briefing.documento) {
                    await tx.documento.update({ where: { id: briefing.documento.id }, data: { localizado: data.localizado } });
                    return;
                }
                const documento = await tx.documento.create({
                    data: { descricao: `Briefing nº ${id} - ${briefing.titulo}`, localizado: data.localizado, clientes: { create: { clienteId } } },
                    select: { id: true },
                });
                await tx.briefing.update({ where: { id }, data: { documentoId: documento.id } });
            });
            return await this.briefingBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Prepara o contrato (ADR 016): cada endereço do briefing vira um imóvel do cliente, ou reaproveita o imóvel
     * do cliente com o mesmo CEP, número e complemento. O imóvel fica ligado à resposta do endereço.
     * Exige o briefing sem pendências e Criar ou Editar em Clientes, porque cria imóveis.
     */
    async briefingCriarImoveis(id: number, usuarioId: string) {
        try {
            if (!(await cargoPermite(this.prisma, usuarioId, ENTIDADE.CLIENTE, 'criar', 'editar'))) {
                throw new ForbiddenException('Criar os imóveis do briefing exige Criar ou Editar em Clientes.');
            }
            const briefing = await this.buscar(this.prisma, id);
            const clienteId = this.exigirCliente(briefing);
            const campos = camposDe(briefing);
            const faltam = pendencias(campos, briefing.respostas);
            if (faltam.length) {
                throw new BadRequestException(`Responda os campos obrigatórios antes: ${faltam.join(', ')}.`);
            }
            const imoveis = imoveisDoBriefing(campos, briefing.respostas);
            if (!imoveis.length) {
                throw new BadRequestException('O briefing não tem endereço de imóvel preenchido.');
            }
            for (const imovel of imoveis) {
                if (!enderecoCompleto(imovel.endereco)) {
                    throw new BadRequestException(`${imovel.rotulo}: complete o endereço (CEP, UF, cidade, bairro, logradouro e número).`);
                }
                if (!imovel.tipoImovelId) {
                    throw new BadRequestException(`${imovel.rotulo}: informe o tipo de imóvel.`);
                }
            }

            const resultado = await this.prisma.$transaction(async (tx) => {
                const doCliente = await tx.imovel.findMany({
                    where: { ativo: true, clientes: { some: { clienteId } } },
                    select: { id: true, cep: true, numero: true, complemento: true },
                });
                const lista: { rotulo: string; imovelId: number; criado: boolean }[] = [];
                for (const imovel of imoveis) {
                    const { endereco: e } = imovel;
                    const mesmo = (i: { cep: string; numero: string; complemento: string | null }) =>
                        i.cep === e.cep && i.numero.trim().toLowerCase() === e.numero.toLowerCase()
                        && (i.complemento?.trim().toLowerCase() || null) === (e.complemento?.toLowerCase() || null);
                    const ligado = imovel.imovelId ? doCliente.find(i => i.id === imovel.imovelId) : undefined;
                    const existente = ligado ?? doCliente.find(mesmo);
                    let imovelId = existente?.id;
                    if (!imovelId) {
                        const criado = await tx.imovel.create({
                            data: {
                                cep: e.cep,
                                estado: e.estado,
                                cidade: e.cidade,
                                bairro: e.bairro,
                                logradouro: e.logradouro,
                                numero: e.numero,
                                complemento: e.complemento,
                                tipoImovelId: imovel.tipoImovelId,
                                areaTotal: imovel.areaTotal,
                                areaUtil: imovel.areaUtil,
                                clientes: { create: { clienteId } },
                            },
                            select: { id: true, cep: true, numero: true, complemento: true },
                        });
                        doCliente.push(criado);
                        imovelId = criado.id;
                    }
                    if (imovel.imovelId !== imovelId) {
                        await tx.respostaBriefing.update({ where: { id: imovel.respostaId }, data: { imovelId } });
                    }
                    lista.push({ rotulo: imovel.rotulo, imovelId, criado: !existente });
                }
                return lista;
            });
            return { briefingId: id, clienteId, imoveis: resultado };
        } catch (erro) {
            throw erro;
        }
    }

    /**
     * Sugestão do contrato que nasce do briefing: cliente, título e os imóveis já criados, cada um com os
     * tipos de serviço do briefing. `pendentes`: imóveis do briefing ainda sem imóvel do cadastro.
     */
    async briefingBuscarContrato(id: number) {
        try {
            const briefing = await this.buscar(this.prisma, id);
            const clienteId = this.exigirCliente(briefing);
            const imoveis = imoveisDoBriefing(camposDe(briefing), briefing.respostas);
            return {
                briefingId: id,
                clienteId,
                titulo: briefing.titulo,
                imoveis: imoveis.flatMap(i => (i.imovelId ? [{ imovelId: i.imovelId, rotulo: i.rotulo, tipoServicoIds: i.tipoServicoIds }] : [])),
                pendentes: imoveis.filter(i => !i.imovelId).map(i => i.rotulo),
            };
        } catch (erro) {
            throw erro;
        }
    }

    private async buscar(client: Prisma.TransactionClient, id: number): Promise<BriefingCompleto> {
        const briefing = await client.briefing.findFirst({ where: { id, ativo: true }, include: INCLUDE_BRIEFING });
        if (!briefing) {
            throw new NotFoundException(`Briefing com ID ${id} não encontrado.`);
        }
        return briefing;
    }

    private exigirCliente(briefing: { clienteId: number | null }) {
        if (!briefing.clienteId) {
            throw new BadRequestException('O briefing é de um lead: converta o lead em cliente antes.');
        }
        return briefing.clienteId;
    }

    /** O briefing é de um cliente ou de um lead. Lead já convertido leva ao cliente dele. */
    private async validarVinculo(clienteId?: number | null, leadId?: number | null) {
        if (!clienteId && !leadId) {
            throw new BadRequestException('Informe o cliente ou o lead do briefing.');
        }
        if (leadId) {
            const lead = await this.prisma.lead.findFirst({ where: { id: leadId, ativo: true }, select: { clienteId: true } });
            if (!lead) throw new NotFoundException(`Lead com ID ${leadId} não encontrado.`);
            if (clienteId && lead.clienteId !== clienteId) {
                throw new BadRequestException('O lead não é deste cliente: informe só o cliente ou só o lead.');
            }
            clienteId = lead.clienteId ?? null;
        }
        if (clienteId) {
            const cliente = await this.prisma.cliente.findFirst({ where: { id: clienteId, ativo: true }, select: { id: true } });
            if (!cliente) throw new NotFoundException(`Cliente com ID ${clienteId} não encontrado.`);
        }
        return { clienteId: clienteId ?? null, leadId: leadId ?? null };
    }

    /** Tipo de imóvel e tipos de serviço respondidos existem no catálogo */
    private async validarCatalogo(respostas: { campo: CampoDoBriefing; valor: Prisma.InputJsonValue | null }[]) {
        const doTipo = (tipo: CodigoTipoCampo) => respostas.filter(r => r.campo.tipoCampo.codigo === tipo);
        const tiposImovel = [...new Set(doTipo(TIPO_CAMPO.TIPO_IMOVEL).map(r => r.valor as number))];
        const tiposServico = [...new Set(doTipo(TIPO_CAMPO.TIPOS_SERVICO).flatMap(r => r.valor as number[]))];
        if (tiposImovel.length && await this.prisma.tipoImovel.count({ where: { id: { in: tiposImovel } } }) !== tiposImovel.length) {
            throw new NotFoundException('Tipo de imóvel não encontrado.');
        }
        if (tiposServico.length && await this.prisma.tipoServico.count({ where: { id: { in: tiposServico }, ativo: true } }) !== tiposServico.length) {
            throw new NotFoundException('Um ou mais tipos de serviço não foram encontrados.');
        }
    }
}
