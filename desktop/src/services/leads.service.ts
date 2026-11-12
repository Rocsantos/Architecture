import { request, RespostaDTO } from './api';

// Leads (`backend/src/pessoas/lead`, ADR 010): interessados que ainda não são clientes.
// Viram cliente pelo cadastro de cliente com `leadId` (`clienteCadastrar`).

/** Canal por onde o lead chegou (tabela de apoio do seed) */
export interface IMeioContato {
    id: number;
    nome: string;
}

export interface LeadResponse {
    id: number;
    /** Primeiro nome */
    nome: string;
    email: string | null;
    celular: string | null;
    meioContatoId: number;
    /** Data de calendário (meia-noite UTC) */
    ultimoContatoEm: string;
    clienteId: number | null;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm: string | null;
    meioContato: IMeioContato;
}

export interface LeadPayload {
    nome: string;
    email: string | null;
    celular: string | null;
    meioContatoId: number;
    /** AAAA-MM-DD. Sem ele, o backend grava hoje */
    ultimoContatoEm?: string;
}

export interface LeadFiltro {
    /** Nome, e-mail ou celular */
    busca?: string;
    meioContatoId?: number;
    /** AAAA-MM-DD */
    criadoDe?: string;
    criadoAte?: string;
    /** Último contato neste dia ou antes (AAAA-MM-DD) */
    ultimoContatoAte?: string;
}

export interface LeadsLista {
    leads: LeadResponse[];
    total: number;
}

/** Leads que ainda não viraram cliente, do mais tempo sem contato para o mais recente */
export async function leadBuscarTodos(pagina: number = 1, tamanho: number = 20, filtros: LeadFiltro = {}): Promise<LeadsLista> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    for (const [chave, valor] of Object.entries(filtros)) {
        if (valor !== undefined && valor !== '') params.set(chave, String(valor).trim());
    }
    const resposta = await request<RespostaDTO<LeadResponse[]>>(`/lead?${params}`);
    return { leads: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function leadBuscarPorId(id: number): Promise<LeadResponse> {
    const resposta = await request<RespostaDTO<LeadResponse>>(`/lead/${id}`);
    return resposta.data;
}

let meiosEmCache: Promise<IMeioContato[]> | null = null;

/** Canais de origem. Lista fixa do seed: fica em cache na sessão */
export function leadBuscarMeiosContato(): Promise<IMeioContato[]> {
    meiosEmCache ??= request<RespostaDTO<IMeioContato[]>>('/lead/meios-contato')
        .then(resposta => resposta.data ?? [])
        .catch(err => {
            meiosEmCache = null;
            throw err;
        });
    return meiosEmCache;
}

export async function leadCadastrar(data: LeadPayload): Promise<LeadResponse> {
    const resposta = await request<RespostaDTO<LeadResponse>>('/lead', { method: 'POST', body: JSON.stringify(data) });
    return resposta.data;
}

/** Atualiza o lead, inclusive o último contato. Lead convertido em cliente não muda */
export async function leadAtualizar(id: number, data: Partial<LeadPayload>): Promise<LeadResponse> {
    const resposta = await request<RespostaDTO<LeadResponse>>(`/lead/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    return resposta.data;
}

/** Desativa o lead */
export async function leadDeletar(id: number): Promise<void> {
    await request(`/lead/${id}`, { method: 'DELETE' });
}
