import { request, RespostaDTO } from './api';

// Modelos de contrato (GET aberto a quem está logado; escrita exige MODELO_CONTRATO)

export interface ModeloContratoResumo {
    id: number;
    titulo: string;
    tipoServicoId: number;
    padrao: boolean;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm: string | null;
    tipoServico: { id: number; titulo: string };
}

export interface ModeloContratoResponse extends ModeloContratoResumo {
    texto: string;
}

export interface ModeloContratoPayload {
    titulo: string;
    tipoServicoId: number;
    texto: string;
    padrao: boolean;
}

export interface ModeloContratoFiltro {
    tipoServicoId?: number;
    titulo?: string;
}

export interface CampoMesclagem {
    chave: string;
    descricao: string;
    exemplo: string;
}

export interface ModelosContratoLista {
    modelos: ModeloContratoResumo[];
    total: number;
}

/** Lista sem o texto. O texto vem em `modeloContratoBuscarPorId`. */
export async function modeloContratoBuscarTodos(
    pagina: number = 1,
    tamanho: number = 15,
    filtros: ModeloContratoFiltro = {},
): Promise<ModelosContratoLista> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.tipoServicoId) params.set('tipoServicoId', String(filtros.tipoServicoId));
    if (filtros.titulo?.trim()) params.set('titulo', filtros.titulo.trim());
    const resposta = await request<RespostaDTO<ModeloContratoResumo[]>>(`/modelo-contrato?${params}`);
    return { modelos: resposta.data ?? [], total: resposta.total ?? 0 };
}

/** Campos aceitos no texto, como `{{cliente.nome}}` */
export async function modeloContratoBuscarCampos(): Promise<CampoMesclagem[]> {
    const resposta = await request<RespostaDTO<CampoMesclagem[]>>('/modelo-contrato/campos');
    return resposta.data ?? [];
}

export async function modeloContratoBuscarPorId(id: number): Promise<ModeloContratoResponse> {
    const resposta = await request<RespostaDTO<ModeloContratoResponse>>(`/modelo-contrato/${id}`);
    return resposta.data;
}

export async function modeloContratoCadastrar(data: ModeloContratoPayload): Promise<ModeloContratoResponse> {
    const resposta = await request<RespostaDTO<ModeloContratoResponse>>('/modelo-contrato', {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function modeloContratoAtualizar(id: number, data: ModeloContratoPayload): Promise<ModeloContratoResponse> {
    const resposta = await request<RespostaDTO<ModeloContratoResponse>>(`/modelo-contrato/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function modeloContratoDeletar(id: number): Promise<void> {
    await request(`/modelo-contrato/${id}`, { method: 'DELETE' });
}
