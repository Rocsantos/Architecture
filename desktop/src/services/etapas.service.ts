import { request, RespostaDTO } from './api';
import type { IFase } from './fases.service';

// Etapas de cada tipo de serviço: os cards do template do fluxograma, na coluna da fase (ADR 013)

export interface IEtapa {
    id: number;
    tipoServicoId: number;
    /** Vazia só nas etapas criadas antes do ADR 013 */
    faseId: number | null;
    titulo: string;
    descricao: string | null;
    /** Posição do card na coluna da fase */
    ordem: number;
    ativo?: boolean;
}

export interface EtapaResponse extends IEtapa {
    tipoServico: { id: number; titulo: string };
    fase: IFase | null;
}

export interface EtapaPayload {
    tipoServicoId: number;
    faseId: number;
    titulo: string;
    descricao: string | null;
}

/** Seta do fluxograma: a origem vem antes do destino */
export interface ConexaoFluxo {
    origemId: number;
    destinoId: number;
}

/** Fase e posição de um card, para gravar o fluxograma montado no editor */
export interface PosicaoFluxo {
    id: number;
    faseId: number;
    ordem: number;
}

/** GET /etapa/fluxo: o template do tipo, com as etapas dos filhos se pedido */
export interface TemplateFluxo {
    tipoServicoId: number;
    tipos: { id: number; titulo: string }[];
    fases: IFase[];
    etapas: EtapaResponse[];
    conexoes: ConexaoFluxo[];
}

/** Template do tipo de serviço. Com `comAssociados`, entram as etapas dos tipos filhos */
export async function etapaBuscarFluxo(tipoServicoId: number, comAssociados: boolean): Promise<TemplateFluxo> {
    const params = new URLSearchParams({ tipoServicoId: String(tipoServicoId), comAssociados: String(comAssociados) });
    const resposta = await request<RespostaDTO<TemplateFluxo>>(`/etapa/fluxo?${params}`);
    return resposta.data;
}

/** Grava fases, posições e setas das etapas mostradas no editor */
export async function etapaSalvarFluxo(posicoes: PosicaoFluxo[], conexoes: ConexaoFluxo[]): Promise<void> {
    await request('/etapa/fluxo', { method: 'PUT', body: JSON.stringify({ posicoes, conexoes }) });
}

/** A etapa nova entra no fim da coluna da fase */
export async function etapaCadastrar(data: EtapaPayload): Promise<EtapaResponse> {
    const resposta = await request<RespostaDTO<EtapaResponse>>('/etapa', { method: 'POST', body: JSON.stringify(data) });
    return resposta.data;
}

export async function etapaAtualizar(id: number, data: Partial<EtapaPayload>): Promise<EtapaResponse> {
    const resposta = await request<RespostaDTO<EtapaResponse>>(`/etapa/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    return resposta.data;
}

/** Desativa a etapa e tira as setas dela. Linhas do tempo já copiadas para projetos continuam */
export async function etapaDeletar(id: number): Promise<void> {
    await request(`/etapa/${id}`, { method: 'DELETE' });
}
