import { request, RespostaDTO } from './api';
import type { IEtapa } from './ordensServico.service';

// Etapas de cada tipo de serviço. Viram o checklist da OS (regra 4), na ordem definida aqui.

export interface EtapaResponse extends IEtapa {
    tipoServico: { id: number; titulo: string };
}

export interface EtapaPayload {
    tipoServicoId: number;
    titulo: string;
    descricao: string | null;
}

/** Um tipo de serviço tem poucas etapas: a tela carrega até este limite */
const LIMITE_ETAPAS = 100;

/** Etapas ativas de um tipo, na ordem do checklist */
export async function etapaBuscarTodos(tipoServicoId: number, titulo?: string): Promise<EtapaResponse[]> {
    const params = new URLSearchParams({ pagina: '1', tamanho: String(LIMITE_ETAPAS), tipoServicoId: String(tipoServicoId) });
    if (titulo?.trim()) params.set('titulo', titulo.trim());
    const resposta = await request<RespostaDTO<EtapaResponse[]>>(`/etapa?${params}`);
    return resposta.data ?? [];
}

export async function etapaCadastrar(data: EtapaPayload): Promise<EtapaResponse> {
    const resposta = await request<RespostaDTO<EtapaResponse>>('/etapa', { method: 'POST', body: JSON.stringify(data) });
    return resposta.data;
}

export async function etapaAtualizar(id: number, data: Partial<EtapaPayload>): Promise<EtapaResponse> {
    const resposta = await request<RespostaDTO<EtapaResponse>>(`/etapa/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    return resposta.data;
}

/** Desativa a etapa. Itens já criados nos checklists das OS continuam */
export async function etapaDeletar(id: number): Promise<void> {
    await request(`/etapa/${id}`, { method: 'DELETE' });
}

/** Regrava a ordem: a lista precisa ter todas as etapas ativas do tipo */
export async function etapaOrdenar(tipoServicoId: number, etapaIds: number[]): Promise<EtapaResponse[]> {
    const resposta = await request<RespostaDTO<EtapaResponse[]>>('/etapa/ordenar', {
        method: 'PUT',
        body: JSON.stringify({ tipoServicoId, etapaIds }),
    });
    return resposta.data ?? [];
}
