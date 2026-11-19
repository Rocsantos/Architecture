import { request, RespostaDTO } from './api';
import { limparCacheCatalogos } from './catalogos.service';

/** Fase do trabalho: uma coluna do fluxograma, no catálogo único do escritório (ADR 013) */
export interface IFase {
    id: number;
    nome: string;
    /** Posição da coluna, da esquerda para a direita */
    ordem: number;
    ativo: boolean;
}

export interface FasePayload {
    nome: string;
    ordem?: number;
}

export async function faseCadastrar(data: FasePayload): Promise<IFase> {
    const resposta = await request<RespostaDTO<IFase>>('/fase', { method: 'POST', body: JSON.stringify(data) });
    limparCacheCatalogos('fases');
    return resposta.data;
}

export async function faseAtualizar(id: number, data: Partial<FasePayload>): Promise<IFase> {
    const resposta = await request<RespostaDTO<IFase>>(`/fase/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    limparCacheCatalogos('fases');
    return resposta.data;
}

/** Desativa a fase. O que já está nela continua na coluna */
export async function faseDeletar(id: number): Promise<void> {
    await request(`/fase/${id}`, { method: 'DELETE' });
    limparCacheCatalogos('fases');
}
