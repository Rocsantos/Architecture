import { request, RespostaDTO } from './api';
import { lerArquivo, salvarNaPastaDoCliente } from './arquivos.service';
import { nomeDoCliente } from './clientes.service';
import type { IImovel } from './imoveis.service';
import type { IClienteResumoOS } from './ordensServico.service';
import { gerarPdfDeTexto } from './pdf.service';

// =========================================================================
// Tipos fiéis aos includes de backend/src/contrato/contrato/contrato.service.ts
// =========================================================================

export type CodigoSituacaoContrato = 'RASCUNHO' | 'AGUARDANDO_ASSINATURA' | 'ASSINADO';

export interface ISituacaoContrato {
    id: number;
    codigo: CodigoSituacaoContrato;
    nome: string;
}

export interface IDocumentoResumo {
    id: number;
    descricao: string;
    localizado: string;
}

/** Campos comuns à versão e ao aditivo: texto selado, autor e PDFs */
interface ITextoSelado {
    id: number;
    contratoId: number;
    numero: number;
    texto: string;
    hash: string;
    criadoPorId: string;
    documentoId: number | null;
    documentoAssinadoId: number | null;
    criadoEm: string;
    criadoPor: { id: string; username: string };
    documento: IDocumentoResumo | null;
    documentoAssinado: IDocumentoResumo | null;
    /** Dados do cadastro no selo (ADR 012). Nulo nos selados antes dele */
    retrato: IRetratoContrato | null;
}

/** Imóvel do contrato no selo, com o proprietário e os tipos marcados para ele (ADR 016) */
export interface IRetratoImovel {
    id: number;
    imovelId: number;
    ordem: number;
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento: string | null;
    tipo: string | null;
    /** Decimal do banco, em texto (m²) */
    areaTotal: string | null;
    areaUtil: string | null;
    proprietarioNome: string | null;
    proprietarioDocumento: string | null;
    proprietarioMeioContato: string | null;
    proprietarioContato: string | null;
    /** Na ordem da árvore: cada pai seguido dos filhos (`grupo` é o título do pai) */
    tiposServico: { id: number; tipoServicoId: number; titulo: string; descricao: string; grupo: string | null; ordem: number }[];
}

/** Retrato do cadastro gravado no selo: não muda se o cliente, o imóvel ou o tipo mudarem */
export interface IRetratoContrato {
    id: number;
    contratanteNome: string;
    /** CPF ou CNPJ, só dígitos */
    contratanteDocumento: string;
    contratanteRg: string | null;
    contratanteEstadoCivil: string | null;
    contratanteEmail: string | null;
    contratanteTelefone: string | null;
    representanteNome: string | null;
    representanteCpf: string | null;
    representanteRg: string | null;
    representanteCargo: string | null;
    criadoEm: string;
    /** Na ordem do contrato */
    imoveis: IRetratoImovel[];
}

export interface IVersaoContrato extends ITextoSelado {
    assinadaEm: string | null;
}

export interface IAditivoContrato extends ITextoSelado {
    titulo: string;
    assinadoEm: string | null;
}

export interface ContratoResumo {
    id: number;
    titulo: string;
    observacao: string | null;
    clienteId: number;
    /** Empresa contratante. Nula: contrato em nome da pessoa física (ADR 010) */
    pjId: number | null;
    /** Briefing de onde o contrato nasceu (ADR 016) */
    briefingId: number | null;
    modeloContratoId: number;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm: string | null;
    cliente: IClienteResumoOS;
    pj: { id: number; razaoSocial: string; cnpj: string; representante: { id: number; nome: string } | null } | null;
    /** Na ordem do contrato: o primeiro é o dos campos {{imovel.*}} (ADR 016) */
    imoveis: ImovelDoContrato[];
    modelo: { id: number; titulo: string; tipoServicoId: number };
    situacao: ISituacaoContrato;
    briefing: { id: number; titulo: string } | null;
    _count: { versoes: number; aditivos: number };
}

/** Imóvel do contrato com os tipos marcados para ele (ADR 016) */
export interface ImovelDoContrato {
    imovelId: number;
    ordem: number;
    imovel: IImovel;
    tiposServico: TipoDoContrato[];
}

/** Tipos de todos os imóveis do contrato, cada um uma vez, para as listas */
export const tiposDoContrato = (contrato: { imoveis: ImovelDoContrato[] }): TipoDoContrato[] =>
    [...new Map(contrato.imoveis.flatMap(i => i.tiposServico).map(t => [t.tipoServicoId, t])).values()];

/** GET /contrato/:id traz as versões e os aditivos, do mais novo para o mais antigo */
export interface ContratoResponse extends ContratoResumo {
    versoes: IVersaoContrato[];
    aditivos: IAditivoContrato[];
    /** Projeto nascido do contrato assinado (regra 2), se já existe */
    projeto: { id: number; titulo: string; ativo: boolean } | null;
}

export interface ContratoPayload {
    titulo: string;
    clienteId: number;
    /** Empresa do cliente, com representante legal. `null`: em nome da pessoa física */
    pjId: number | null;
    /** Imóveis do cliente na ordem do contrato, cada um com os tipos marcados (ADR 016) */
    imoveis: { imovelId: number; tiposServicoIds: number[] }[];
    modeloContratoId: number;
    /** Briefing do mesmo cliente de onde o contrato nasce */
    briefingId: number | null;
    observacao: string | null;
}

export interface ContratoFiltro {
    clienteId?: number;
    tipoServicoId?: number;
    titulo?: string;
}

export interface ContratosLista {
    contratos: ContratoResumo[];
    total: number;
}

/** Versão ou aditivo, para as ações comuns de PDF e assinatura */
export type DocumentoSelado =
    | { tipo: 'versao'; item: IVersaoContrato }
    | { tipo: 'aditivo'; item: IAditivoContrato };

/** Tipo marcado no contrato, com os pais no catálogo, para agrupar os filhos (ADR 012) */
export interface TipoDoContrato {
    tipoServicoId: number;
    tipoServico: { id: number; titulo: string; referentes?: { servicoPaiId: number }[] };
}

export interface GrupoDeTipos {
    id: number;
    titulo: string;
    /** Filhos marcados, pelo título */
    filhos: string[];
}

const porTitulo = (a: { titulo: string }, b: { titulo: string }) => a.titulo.localeCompare(b.titulo, 'pt-BR');

/**
 * Agrupa os tipos marcados como no checklist em árvore: cada tipo sem pai marcado, com os filhos marcados.
 * Um filho com dois pais marcados fica sob o primeiro pelo título, como no backend.
 */
export function agruparTiposDoContrato(tipos: TipoDoContrato[]): GrupoDeTipos[] {
    const lista = tipos.map(t => t.tipoServico);
    const paiDe = (t: TipoDoContrato['tipoServico']) =>
        lista.filter(p => p.id !== t.id && t.referentes?.some(r => r.servicoPaiId === p.id)).sort(porTitulo)[0];
    return lista
        .filter(t => !paiDe(t))
        .sort(porTitulo)
        .map(raiz => ({
            id: raiz.id,
            titulo: raiz.titulo,
            filhos: lista.filter(t => paiDe(t)?.id === raiz.id).sort(porTitulo).map(t => t.titulo),
        }));
}

/** A empresa contratante ou, sem ela, o nome do cliente */
export const nomeClienteContrato = (contrato: Pick<ContratoResumo, 'cliente' | 'pj'>) =>
    contrato.pj?.razaoSocial || nomeDoCliente(contrato.cliente);

export const rotuloSelado = ({ tipo, item }: DocumentoSelado) =>
    tipo === 'versao' ? `Versão ${item.numero}` : `Aditivo ${item.numero}`;

const segmento = ({ tipo, item }: DocumentoSelado) => `${tipo}/${item.id}`;

/** Nome do arquivo na pasta do cliente. Sem acento, para qualquer compartilhamento de rede aceitar. */
const nomeArquivo = (contratoId: number, { tipo, item }: DocumentoSelado, assinado: boolean) =>
    `Contrato ${contratoId} - ${tipo === 'versao' ? 'versao' : 'aditivo'} ${item.numero}${assinado ? ' - assinado' : ''}.pdf`;

// =========================================================================
// Integração com o backend
// =========================================================================

export async function contratoBuscarTodos(pagina: number = 1, tamanho: number = 15, filtros: ContratoFiltro = {}): Promise<ContratosLista> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    if (filtros.tipoServicoId) params.set('tipoServicoId', String(filtros.tipoServicoId));
    if (filtros.titulo?.trim()) params.set('titulo', filtros.titulo.trim());
    const resposta = await request<RespostaDTO<ContratoResumo[]>>(`/contrato?${params}`);
    return { contratos: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function contratoBuscarPorId(id: number): Promise<ContratoResponse> {
    const resposta = await request<RespostaDTO<ContratoResponse>>(`/contrato/${id}`);
    return resposta.data;
}

/** Texto do modelo já mesclado com os dados do contrato, para revisar antes de selar */
export async function contratoBuscarPrevia(id: number): Promise<string> {
    const resposta = await request<RespostaDTO<{ texto: string }>>(`/contrato/${id}/previa`);
    return resposta.data.texto;
}

export async function contratoCadastrar(data: ContratoPayload): Promise<ContratoResponse> {
    const resposta = await request<RespostaDTO<ContratoResponse>>('/contrato', {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function contratoAtualizar(id: number, data: ContratoPayload): Promise<ContratoResponse> {
    const resposta = await request<RespostaDTO<ContratoResponse>>(`/contrato/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function contratoDeletar(id: number): Promise<void> {
    await request(`/contrato/${id}`, { method: 'DELETE' });
}

/** Sela uma versão nova. Depois da assinatura, o backend recusa (409): a mudança vira aditivo. */
export async function contratoCadastrarVersao(id: number, texto: string): Promise<IVersaoContrato> {
    const resposta = await request<RespostaDTO<IVersaoContrato>>(`/contrato/${id}/versao`, {
        method: 'POST',
        body: JSON.stringify({ texto }),
    });
    return resposta.data;
}

export async function contratoCadastrarAditivo(id: number, data: { titulo: string; texto: string }): Promise<IAditivoContrato> {
    const resposta = await request<RespostaDTO<IAditivoContrato>>(`/contrato/${id}/aditivo`, {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

/**
 * Gera o PDF da versão ou do aditivo, grava na pasta do cliente pelo Rust e registra o caminho no backend.
 * Gerar de novo substitui o arquivo anterior: a tela confirma antes.
 */
export async function contratoGerarPdf(contrato: ContratoResumo, selado: DocumentoSelado): Promise<string> {
    const conteudo = await gerarPdfDeTexto({
        texto: selado.item.texto,
        identificacao: `Contrato nº ${contrato.id} · ${rotuloSelado(selado)} · ${contrato.titulo}`,
        hash: selado.item.hash,
    });
    const caminho = await salvarNaPastaDoCliente(
        contrato.cliente.id, nomeDoCliente(contrato.cliente), nomeArquivo(contrato.id, selado, false), conteudo,
    );
    await request(`/contrato/${contrato.id}/${segmento(selado)}/pdf`, {
        method: 'PUT',
        body: JSON.stringify({ localizado: caminho }),
    });
    return caminho;
}

/**
 * Grava o PDF assinado na pasta do cliente e registra a assinatura (regra 9).
 * Na versão, o contrato passa a "Assinado".
 */
export async function contratoEnviarAssinado(
    contrato: ContratoResumo,
    selado: DocumentoSelado,
    arquivo: File,
    dataAssinatura: string,
): Promise<void> {
    const caminho = await salvarNaPastaDoCliente(
        contrato.cliente.id, nomeDoCliente(contrato.cliente), nomeArquivo(contrato.id, selado, true), await lerArquivo(arquivo),
    );
    await request(`/contrato/${contrato.id}/${segmento(selado)}/assinatura`, {
        method: 'PUT',
        body: JSON.stringify({ localizado: caminho, dataAssinatura }),
    });
}
