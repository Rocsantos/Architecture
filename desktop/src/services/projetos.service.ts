import { request, RespostaDTO } from './api';
import { nomeDoCliente } from './clientes.service';
import type { ImovelDoContrato } from './contratos.service';
import type { ISituacao } from './catalogos.service';
import type { ConexaoFluxo, PosicaoFluxo } from './etapas.service';
import type { IFase } from './fases.service';
import type { IClienteResumoOS, OrdemServicoResponse } from './ordensServico.service';

// Projeto: nasce na assinatura do contrato, com a linha do tempo copiada dos templates (regra 2, ADR 013).

export interface ProjetoResumo {
    id: number;
    contratoId: number;
    titulo: string;
    observacao: string | null;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm: string | null;
    contrato: {
        id: number;
        titulo: string;
        cliente: IClienteResumoOS;
        /** Empresa contratante do contrato, se houver (ADR 010) */
        pj: { id: number; razaoSocial: string; cnpj: string } | null;
        /** Na ordem do contrato, cada um com os tipos marcados (ADR 016) */
        imoveis: ImovelDoContrato[];
    };
    _count: { ordensDeServico: number };
}

/** GET /projeto/:id traz as OS ativas, ordenadas pelo prazo */
export interface ProjetoResponse extends ProjetoResumo {
    ordensDeServico: OrdemServicoResponse[];
}

// =========================================================================
// Linha do tempo do projeto: o fluxograma copiado dos templates na assinatura (ADR 013)
// =========================================================================

/** OS de uma etapa da linha do tempo, como aparece no card */
export interface OsDaEtapa {
    id: number;
    titulo: string;
    dataPrazo: string;
    responsavel: { id: string; username: string };
    situacao: ISituacao | null;
}

/** Etapa (card) da linha do tempo do projeto */
export interface ItemLinhaDoTempo {
    id: number;
    projetoId: number;
    /** Etapa do template de onde veio. Nula: criada à mão no projeto */
    etapaId: number | null;
    tipoServicoId: number;
    /** Imóvel do contrato a que a etapa se refere. Nulo: o projeto todo (ADR 016) */
    imovelId: number | null;
    faseId: number | null;
    titulo: string;
    descricao: string | null;
    ordem: number;
    /** Data em que a etapa foi marcada como concluída */
    dataConclusao: string | null;
    tipoServico: { id: number; titulo: string };
    imovel: EnderecoDoImovel | null;
    fase: IFase | null;
    ordensDeServico: OsDaEtapa[];
}

/** Endereço do imóvel da etapa, para o card e o filtro */
export interface EnderecoDoImovel {
    id: number;
    logradouro: string;
    numero: string;
    complemento: string | null;
    bairro: string;
    cidade: string;
    estado: string;
    cep: string;
}

export interface LinhaDoTempoProjeto {
    projetoId: number;
    fases: IFase[];
    /** Imóveis do contrato, na ordem: o template foi copiado uma vez para cada um (ADR 016) */
    imoveis: { ordem: number; imovel: EnderecoDoImovel }[];
    itens: ItemLinhaDoTempo[];
    conexoes: ConexaoFluxo[];
}

export interface ItemLinhaDoTempoPayload {
    tipoServicoId: number;
    faseId: number;
    /** Imóvel do contrato. Vazio: o projeto todo (ADR 016) */
    imovelId?: number | null;
    titulo: string;
    descricao: string | null;
}

export interface ProjetoFiltro {
    clienteId?: number;
    titulo?: string;
    /** Responsável ou revisor de alguma OS do projeto */
    usuarioId?: string;
    tipoServicoId?: number;
}

export interface ProjetosLista {
    projetos: ProjetoResumo[];
    total: number;
}

/** A empresa contratante ou, sem ela, o nome do cliente */
export const nomeClienteProjeto = (projeto: Pick<ProjetoResumo, 'contrato'>) =>
    projeto.contrato.pj?.razaoSocial || nomeDoCliente(projeto.contrato.cliente);

export async function projetoBuscarTodos(pagina: number = 1, tamanho: number = 15, filtros: ProjetoFiltro = {}): Promise<ProjetosLista> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    if (filtros.titulo?.trim()) params.set('titulo', filtros.titulo.trim());
    if (filtros.usuarioId) params.set('usuarioId', filtros.usuarioId);
    if (filtros.tipoServicoId) params.set('tipoServicoId', String(filtros.tipoServicoId));
    const resposta = await request<RespostaDTO<ProjetoResumo[]>>(`/projeto?${params}`);
    return { projetos: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function projetoBuscarPorId(id: number): Promise<ProjetoResponse> {
    const resposta = await request<RespostaDTO<ProjetoResponse>>(`/projeto/${id}`);
    return resposta.data;
}

export async function projetoAtualizar(id: number, data: { titulo: string; observacao: string | null }): Promise<ProjetoResponse> {
    const resposta = await request<RespostaDTO<ProjetoResponse>>(`/projeto/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function projetoDeletar(id: number): Promise<void> {
    await request(`/projeto/${id}`, { method: 'DELETE' });
}

export async function linhaDoTempoBuscar(projetoId: number): Promise<LinhaDoTempoProjeto> {
    const resposta = await request<RespostaDTO<LinhaDoTempoProjeto>>(`/projeto/${projetoId}/linha-do-tempo`);
    return resposta.data;
}

/** Grava fases, posições e setas dos cards; devolve a linha do tempo atualizada */
export async function linhaDoTempoSalvarFluxo(projetoId: number, posicoes: PosicaoFluxo[], conexoes: ConexaoFluxo[]): Promise<LinhaDoTempoProjeto> {
    const resposta = await request<RespostaDTO<LinhaDoTempoProjeto>>(`/projeto/${projetoId}/linha-do-tempo/fluxo`, {
        method: 'PUT',
        body: JSON.stringify({ posicoes, conexoes }),
    });
    return resposta.data;
}

/** Traz as etapas dos templates dos tipos do contrato que ainda não estão no projeto */
export async function linhaDoTempoCopiarTemplates(projetoId: number): Promise<LinhaDoTempoProjeto & { copiadas: number }> {
    const resposta = await request<RespostaDTO<LinhaDoTempoProjeto & { copiadas: number }>>(`/projeto/${projetoId}/linha-do-tempo/templates`, {
        method: 'POST',
    });
    return resposta.data;
}

export async function linhaDoTempoCadastrar(projetoId: number, data: ItemLinhaDoTempoPayload): Promise<ItemLinhaDoTempo> {
    const resposta = await request<RespostaDTO<ItemLinhaDoTempo>>(`/projeto/${projetoId}/linha-do-tempo`, {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function linhaDoTempoAtualizar(
    projetoId: number, itemId: number, data: Partial<Omit<ItemLinhaDoTempoPayload, 'faseId'>> & { concluida?: boolean },
): Promise<ItemLinhaDoTempo> {
    const resposta = await request<RespostaDTO<ItemLinhaDoTempo>>(`/projeto/${projetoId}/linha-do-tempo/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

/** Tira a etapa do fluxograma. Etapa com OS ativa não sai */
export async function linhaDoTempoDeletar(projetoId: number, itemId: number): Promise<void> {
    await request(`/projeto/${projetoId}/linha-do-tempo/${itemId}`, { method: 'DELETE' });
}
