import { request, RespostaDTO } from './api';
import { nomeDoCliente } from './clientes.service';
import type { TipoDoContrato } from './contratos.service';
import type { IImovel } from './imoveis.service';
import type { IClienteResumoOS, OrdemServicoResponse, ServicoOSPayload } from './ordensServico.service';

// Projeto: nasce do contrato assinado (regra 2), com as OS confirmadas pelo usuário (regra 3).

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
        imovel: IImovel;
        tiposServico: TipoDoContrato[];
    };
    _count: { ordensDeServico: number };
}

/** GET /projeto/:id traz as OS ativas, ordenadas pelo prazo */
export interface ProjetoResponse extends ProjetoResumo {
    ordensDeServico: OrdemServicoResponse[];
}

export interface OrdemSugerida {
    titulo: string;
    tipoServicoId: number;
    /** Tipo do contrato que originou a sugestão; nulo quando o próprio tipo não tem filhos */
    tipoPai: { id: number; titulo: string } | null;
}

export interface SugestaoProjeto {
    contratoId: number;
    titulo: string;
    ordens: OrdemSugerida[];
}

/** OS confirmada na criação do projeto. Cliente e imóvel vêm do contrato */
export interface OrdemDoProjetoPayload {
    titulo: string;
    descricao: string | null;
    responsavelId: string;
    revisorId: string;
    situacaoId: number | null;
    dataInicio: string | null;
    dataPrazo: string;
    servicos: ServicoOSPayload[];
}

export interface ProjetoPayload {
    contratoId: number;
    titulo: string;
    observacao: string | null;
    ordens: OrdemDoProjetoPayload[];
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

/** OS sugeridas a partir dos tipos do contrato. Nada é gravado aqui */
export async function projetoBuscarSugestao(contratoId: number): Promise<SugestaoProjeto> {
    const resposta = await request<RespostaDTO<SugestaoProjeto>>(`/projeto/sugestao/${contratoId}`);
    return resposta.data;
}

export async function projetoCadastrar(data: ProjetoPayload): Promise<ProjetoResponse> {
    const resposta = await request<RespostaDTO<ProjetoResponse>>('/projeto', {
        method: 'POST',
        body: JSON.stringify(data),
    });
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
