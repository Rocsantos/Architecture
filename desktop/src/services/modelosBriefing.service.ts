import { request, RespostaDTO } from './api';

// Modelos de briefing: formulários montados por quem tem MODELO_BRIEFING e reutilizados nos briefings (ADR 016).
// Tipos fiéis aos includes de backend/src/briefing/modeloBriefing/modeloBriefing.service.ts

export type CodigoTipoCampo =
    | 'TITULO'
    | 'TEXTO_CURTO'
    | 'TEXTO_LONGO'
    | 'NUMERO'
    | 'DATA'
    | 'SIM_NAO'
    | 'SELECAO'
    | 'CHECKLIST'
    | 'GRUPO'
    | 'ENDERECO_IMOVEL'
    | 'TIPO_IMOVEL'
    | 'AREA_TOTAL'
    | 'AREA_UTIL'
    | 'TIPOS_SERVICO';

export interface ITipoCampoBriefing {
    id: number;
    codigo: CodigoTipoCampo;
    nome: string;
}

/** Campo do modelo ou do briefing (cópia do modelo). `filhos`: os campos do grupo */
export interface ICampoBriefing {
    id: number;
    paiId: number | null;
    rotulo: string;
    chave: string;
    ajuda: string | null;
    obrigatorio: boolean;
    comQuantidade: boolean;
    opcoes: string[] | null;
    ordem: number;
    tipoCampo: ITipoCampoBriefing;
    filhos?: ICampoBriefing[];
}

/** Viram imóvel e tipos de serviço do contrato: no máximo um de cada no formulário e em cada grupo */
export const TIPOS_DO_CADASTRO: CodigoTipoCampo[] = ['ENDERECO_IMOVEL', 'TIPO_IMOVEL', 'AREA_TOTAL', 'AREA_UTIL', 'TIPOS_SERVICO'];
export const TIPOS_COM_OPCOES: CodigoTipoCampo[] = ['SELECAO', 'CHECKLIST'];

export interface ModeloBriefingResumo {
    id: number;
    titulo: string;
    descricao: string | null;
    tipoServicoId: number | null;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm: string | null;
    tipoServico: { id: number; titulo: string } | null;
    _count: { campos: number; briefings: number };
}

export interface ModeloBriefingResponse extends Omit<ModeloBriefingResumo, '_count'> {
    campos: (ICampoBriefing & { filhos: ICampoBriefing[] })[];
}

/** Campo como vai para a API: a árvore inteira, na ordem */
export interface CampoModeloPayload {
    tipo: CodigoTipoCampo;
    rotulo: string;
    chave: string;
    ajuda: string | null;
    obrigatorio: boolean;
    comQuantidade: boolean;
    opcoes: string[] | null;
    campos?: CampoModeloPayload[];
}

export interface ModeloBriefingPayload {
    titulo: string;
    descricao: string | null;
    tipoServicoId: number | null;
    campos: CampoModeloPayload[];
}

export interface ModeloBriefingFiltro {
    titulo?: string;
    tipoServicoId?: number;
}

let tiposEmCache: Promise<ITipoCampoBriefing[]> | null = null;

/** Tipos de campo (tabela de apoio), carregados uma vez */
export function modeloBriefingBuscarTiposCampo(): Promise<ITipoCampoBriefing[]> {
    tiposEmCache ??= request<RespostaDTO<ITipoCampoBriefing[]>>('/modelo-briefing/tipos-campo')
        .then(r => r.data)
        .catch(err => {
            tiposEmCache = null;
            throw err;
        });
    return tiposEmCache;
}

export async function modeloBriefingBuscarTodos(
    pagina: number = 1, tamanho: number = 15, filtros: ModeloBriefingFiltro = {},
): Promise<{ modelos: ModeloBriefingResumo[]; total: number }> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.titulo?.trim()) params.set('titulo', filtros.titulo.trim());
    if (filtros.tipoServicoId) params.set('tipoServicoId', String(filtros.tipoServicoId));
    const resposta = await request<RespostaDTO<ModeloBriefingResumo[]>>(`/modelo-briefing?${params}`);
    return { modelos: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function modeloBriefingBuscarPorId(id: number): Promise<ModeloBriefingResponse> {
    const resposta = await request<RespostaDTO<ModeloBriefingResponse>>(`/modelo-briefing/${id}`);
    return resposta.data;
}

export async function modeloBriefingCadastrar(data: ModeloBriefingPayload): Promise<ModeloBriefingResponse> {
    const resposta = await request<RespostaDTO<ModeloBriefingResponse>>('/modelo-briefing', { method: 'POST', body: JSON.stringify(data) });
    return resposta.data;
}

/** O formulário inteiro é substituído. Briefings já criados têm a cópia deles e não mudam */
export async function modeloBriefingAtualizar(id: number, data: ModeloBriefingPayload): Promise<ModeloBriefingResponse> {
    const resposta = await request<RespostaDTO<ModeloBriefingResponse>>(`/modelo-briefing/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    return resposta.data;
}

export async function modeloBriefingDeletar(id: number): Promise<void> {
    await request(`/modelo-briefing/${id}`, { method: 'DELETE' });
}
