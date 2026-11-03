import { request } from './api';
import { criarSessaoEdicao } from './sessaoEdicao';
import type { IImovelCliente } from './clientes.service';
import type { DocumentoRegistrado } from './documentos.service';
import type { ISituacao, ITipoServicoResumo, IUsuarioResumo } from './catalogos.service';

// =========================================================================
// Interfaces fiéis ao INCLUDE_OS e ao DTO IOrdemDeServico do backend
// =========================================================================

export interface IClienteResumoOS {
    id: number;
    email: string;
    pf: { id: number; nome: string; cpf: string };
    pj: { id: number; razaoSocial: string; cnpj: string } | null;
}

export interface IServicoOS {
    id: number;
    ordemDeServicoId: number;
    tipoServicoId: number;
    observacao: string | null;
    ativo: boolean;
    tipoServico: ITipoServicoResumo;
}

export interface IEtapa {
    id: number;
    tipoServicoId: number;
    titulo: string;
    descricao: string | null;
    ativo?: boolean;
}

export interface ILinhaDoTempo {
    id: number;
    ordemDeServicoId: number;
    etapaId: number;
    titulo: string;
    descricao: string | null;
    dataCriacao: string;
    dataConclusao: string | null;
    etapa: IEtapa;
}

export interface OrdemServicoResponse {
    id: number;
    clienteId: number;
    imovelId: number | null;
    responsavelId: string;
    revisorId: string;
    situacaoId: number | null;
    titulo: string;
    descricao: string | null;
    ativo: boolean;
    dataCriacao: string;
    dataRecebido: string | null;
    dataFinalizacao: string | null;
    dataPrazo: string;

    cliente: IClienteResumoOS;
    imovel: IImovelCliente | null;
    responsavel: IUsuarioResumo;
    revisor: IUsuarioResumo;
    situacao: ISituacao | null;
    servicos: IServicoOS[];
    linhaDoTempo: ILinhaDoTempo[];
    /** Presente apenas em GET /os/:id */
    documentos?: { documento: DocumentoRegistrado }[];
}

export interface OrdensServicoListResponse {
    total: number;
    pagina: number;
    tamanho: number;
    ordensDeServico: OrdemServicoResponse[];
}

export interface ServicoOSPayload {
    /** Informar na edição para manter o serviço já vinculado */
    id?: number;
    tipoServicoId: number;
    observacao?: string | null;
}

export interface OrdemServicoPayload {
    clienteId: number;
    imovelId: number | null;
    responsavelId: string;
    revisorId: string;
    situacaoId: number | null;
    titulo: string;
    descricao: string | null;
    /** ISO 8601 */
    dataPrazo: string;
    dataRecebido: string | null;
    dataFinalizacao: string | null;
    /** Lista completa: na edição, substitui os serviços atuais da OS */
    servicos: ServicoOSPayload[];
}

export interface OrdensServicoFiltros {
    clienteId?: number;
    situacaoId?: number;
}

// =========================================================================
// Métodos de Integração com o Backend NestJS
// =========================================================================

/**
 * Busca as ordens de serviço ativas com paginação, ordenadas pelo prazo
 */
export async function osBuscarTodos(
    pagina: number = 1,
    tamanho: number = 15,
    filtros: OrdensServicoFiltros = {}
): Promise<OrdensServicoListResponse> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    if (filtros.situacaoId) params.set('situacaoId', String(filtros.situacaoId));
    return request<OrdensServicoListResponse>(`/os?${params}`);
}

/**
 * Busca uma ordem de serviço com todas as relações (cliente, imóvel, serviços, documentos)
 */
export async function osBuscarPorId(id: number): Promise<OrdemServicoResponse> {
    return request<OrdemServicoResponse>(`/os/${id}`);
}

/**
 * Cadastra a OS e seus serviços (o backend grava tudo em uma única transação)
 */
export async function osCadastrar(data: OrdemServicoPayload): Promise<OrdemServicoResponse> {
    return request<OrdemServicoResponse>('/os', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}

/**
 * Atualiza a OS e sincroniza a lista de serviços (itens ausentes são desativados)
 */
export async function osAtualiza(id: number, data: OrdemServicoPayload): Promise<OrdemServicoResponse> {
    return request<OrdemServicoResponse>(`/os/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
}

/**
 * Desativa uma ordem de serviço pelo ID
 */
export async function osDeletar(id: number): Promise<{ message: string }> {
    return request<{ message: string }>(`/os/${id}`, {
        method: 'DELETE',
    });
}

/**
 * Marcos da linha do tempo de uma OS, em ordem cronológica
 */
export async function osBuscarLinhaDoTempo(osId: number): Promise<ILinhaDoTempo[]> {
    return request<ILinhaDoTempo[]>(`/etapa/os/${osId}`);
}

// =========================================================================
// OS em Edição (Sessão)
// =========================================================================
const sessaoOs = criarSessaoEdicao('arch_os_edicao_id');

export const setOsEmEdicaoId = sessaoOs.definir;
export const getOsEmEdicaoId = sessaoOs.obter;
export const limparOsEmEdicao = sessaoOs.limpar;
