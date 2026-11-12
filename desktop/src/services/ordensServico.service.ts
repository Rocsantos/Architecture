import { request, RespostaDTO } from './api';
import type { IImovelCliente } from './clientes.service';
import type { DocumentoRegistrado } from './documentos.service';
import type { CodigoCategoria, ISituacao, ITag, ITipoServicoResumo, IUsuarioResumo } from './catalogos.service';

// =========================================================================
// Tipos fiéis ao INCLUDE_OS e aos DTOs de backend/src/projeto/ordemDeServico
// =========================================================================

/** CLIENTE_RESUMO do backend: PF opcional e as empresas do cliente (ADR 010) */
export interface IClienteResumoOS {
    id: number;
    email: string | null;
    pf: { id: number; nome: string; cpf: string } | null;
    pessoasJuridicas: { pj: { id: number; razaoSocial: string; cnpj: string } }[];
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
    ordem: number;
    ativo?: boolean;
}

/** Item do checklist da OS, criado a partir de uma etapa do tipo de serviço */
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

/** Vínculo da OS com uma tag ativa (`OSTag`) */
export interface IOSTag {
    id: number;
    tagId: number;
    osId: number;
    tag: ITag;
}

export interface IHistoricoSituacao {
    id: number;
    situacaoAnteriorId: number | null;
    situacaoNovaId: number;
    ressalva: string | null;
    criadoEm: string;
    usuario: IUsuarioResumo;
    situacaoAnterior: Omit<ISituacao, 'categoria'> | null;
    situacaoNova: Omit<ISituacao, 'categoria'>;
}

export interface OrdemServicoResponse {
    id: number;
    projetoId: number | null;
    clienteId: number;
    imovelId: number | null;
    responsavelId: string;
    revisorId: string;
    situacaoId: number | null;
    titulo: string;
    descricao: string | null;
    ativo: boolean;
    dataCriacao: string;
    dataInicio: string | null;
    dataRecebido: string | null;
    dataFinalizacao: string | null;
    dataPrazo: string;

    cliente: IClienteResumoOS;
    imovel: IImovelCliente | null;
    projeto: { id: number; titulo: string; contratoId: number } | null;
    responsavel: IUsuarioResumo;
    revisor: IUsuarioResumo;
    situacao: ISituacao | null;
    /** Só as tags ativas, pelo nome */
    tags: IOSTag[];
    servicos: IServicoOS[];
    linhaDoTempo: ILinhaDoTempo[];
    /** Presentes apenas em GET /os/:id */
    documentos?: { documento: DocumentoRegistrado }[];
    historicoSituacao?: IHistoricoSituacao[];
}

export interface OrdensServicoLista {
    total: number;
    ordensDeServico: OrdemServicoResponse[];
}

export interface ServicoOSPayload {
    /** Informar na edição para manter o serviço já vinculado */
    id?: number;
    tipoServicoId: number;
    observacao?: string | null;
}

export interface OrdemServicoPayload {
    /** Obrigatório no cadastro: toda OS nova nasce num projeto */
    projetoId?: number;
    /** Só para OS antiga, sem projeto. Na OS de projeto, vêm do contrato */
    clienteId?: number;
    imovelId?: number | null;
    responsavelId: string;
    revisorId: string;
    /** Só no cadastro. Depois, a situação muda por `osAlterarSituacao` */
    situacaoId?: number | null;
    titulo: string;
    descricao: string | null;
    /** ISO 8601 */
    dataInicio: string | null;
    dataPrazo: string;
    dataRecebido: string | null;
    dataFinalizacao: string | null;
    /** Lista completa: na edição, substitui os serviços atuais da OS */
    servicos: ServicoOSPayload[];
}

/** Papel do usuário na OS, para restringir o filtro `usuarioId` */
export type PapelOS = 'responsavel' | 'revisor';

/** Filtros de `GET /os`, comuns à lista e às visões (Gantt, linha do tempo, Kanban e painel) */
export interface OrdensServicoFiltros {
    clienteId?: number;
    projetoId?: number;
    /** Responsável ou revisor; `papel` restringe a um dos dois */
    usuarioId?: string;
    papel?: PapelOS;
    /** Qualquer uma das situações */
    situacaoIds?: number[];
    categorias?: CodigoCategoria[];
    /** OS com pelo menos uma das tags */
    tagIds?: number[];
    /** Só OS fora da categoria Concluída, incluindo as sem situação */
    abertas?: boolean;
    /** Período (yyyy-mm-dd): OS cuja faixa início → prazo cruza o período */
    de?: string;
    ate?: string;
}

/** Grupo do painel: o total e as primeiras OS, pelo prazo */
export interface GrupoPrazo {
    total: number;
    ordens: OrdemServicoResponse[];
}

/** Resposta de `GET /os/prazos`. Atrasadas, hoje e próximos dias contam só as OS abertas */
export interface PainelPrazos {
    /** Data de referência (yyyy-mm-dd), no fuso do escritório */
    hoje: string;
    diasProximos: number;
    atrasadas: GrupoPrazo;
    venceHoje: GrupoPrazo;
    proximosDias: GrupoPrazo;
    /** Todas as OS ativas que passam nos filtros, por categoria da situação */
    porCategoria: { codigo: CodigoCategoria; nome: string; total: number }[];
    semSituacao: number;
}

/** Categoria da situação atual da OS, ou nula se a OS está sem situação */
export const categoriaDaOs = (os: Pick<OrdemServicoResponse, 'situacao'>): CodigoCategoria | null =>
    os.situacao?.categoria.codigo ?? null;

/** Itens do checklist marcados e total */
export const progressoChecklist = (os: Pick<OrdemServicoResponse, 'linhaDoTempo'>) => ({
    feitos: os.linhaDoTempo.filter(item => item.dataConclusao).length,
    total: os.linhaDoTempo.length,
});

function paramsDosFiltros(filtros: OrdensServicoFiltros): URLSearchParams {
    const params = new URLSearchParams();
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    if (filtros.projetoId) params.set('projetoId', String(filtros.projetoId));
    if (filtros.usuarioId) params.set('usuarioId', filtros.usuarioId);
    if (filtros.usuarioId && filtros.papel) params.set('papel', filtros.papel);
    if (filtros.situacaoIds?.length) params.set('situacaoId', filtros.situacaoIds.join(','));
    if (filtros.categorias?.length) params.set('categoria', filtros.categorias.join(','));
    if (filtros.tagIds?.length) params.set('tagId', filtros.tagIds.join(','));
    if (filtros.abertas) params.set('abertas', 'true');
    if (filtros.de) params.set('de', filtros.de);
    if (filtros.ate) params.set('ate', filtros.ate);
    return params;
}

// =========================================================================
// Integração com o backend (respostas em ResponseDTO)
// =========================================================================

/** OS ativas com paginação, ordenadas pelo prazo */
export async function osBuscarTodos(
    pagina: number = 1,
    tamanho: number = 15,
    filtros: OrdensServicoFiltros = {}
): Promise<OrdensServicoLista> {
    const params = paramsDosFiltros(filtros);
    params.set('pagina', String(pagina));
    params.set('tamanho', String(tamanho));
    const resposta = await request<RespostaDTO<OrdemServicoResponse[]>>(`/os?${params}`);
    return { ordensDeServico: resposta.data ?? [], total: resposta.total ?? 0 };
}

const LOTE_VISOES = 100;
/** Teto das visões (Gantt, linha do tempo, Kanban). Acima dele, a tela pede filtros mais estreitos */
export const LIMITE_VISOES = 500;

/**
 * Percorre as páginas de `GET /os` até o total ou o teto, para as visões que mostram tudo de uma vez.
 * `total` é o total do backend: maior que `ordensDeServico.length` indica que a lista foi cortada.
 */
export async function osBuscarParaVisao(filtros: OrdensServicoFiltros): Promise<OrdensServicoLista> {
    const ordensDeServico: OrdemServicoResponse[] = [];
    let total = 0;
    for (let pagina = 1; ordensDeServico.length < LIMITE_VISOES; pagina++) {
        const lote = await osBuscarTodos(pagina, LOTE_VISOES, filtros);
        total = lote.total;
        ordensDeServico.push(...lote.ordensDeServico);
        if (lote.ordensDeServico.length < LOTE_VISOES || ordensDeServico.length >= total) break;
    }
    return { ordensDeServico, total };
}

/** Painel de prazos. O período e `abertas` não se aplicam */
export async function osBuscarPrazos(filtros: OrdensServicoFiltros = {}): Promise<PainelPrazos> {
    const resposta = await request<RespostaDTO<PainelPrazos>>(`/os/prazos?${paramsDosFiltros(filtros)}`);
    return resposta.data;
}

/** Substitui as tags da OS. Responsável, revisor ou quem tem Editar em OS */
export async function osAlterarTags(id: number, tagIds: number[]): Promise<OrdemServicoResponse> {
    const resposta = await request<RespostaDTO<OrdemServicoResponse>>(`/os/${id}/tags`, {
        method: 'PUT',
        body: JSON.stringify({ tagIds }),
    });
    return resposta.data;
}

/** OS com checklist, documentos e histórico de situação */
export async function osBuscarPorId(id: number): Promise<OrdemServicoResponse> {
    const resposta = await request<RespostaDTO<OrdemServicoResponse>>(`/os/${id}`);
    return resposta.data;
}

/** Cadastra a OS no projeto. O backend cria os serviços e o checklist na mesma transação */
export async function osCadastrar(data: OrdemServicoPayload): Promise<OrdemServicoResponse> {
    const resposta = await request<RespostaDTO<OrdemServicoResponse>>('/os', {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

/** Atualiza a OS e sincroniza os serviços (itens ausentes são desativados). Não muda a situação */
export async function osAtualizar(id: number, data: OrdemServicoPayload): Promise<OrdemServicoResponse> {
    const resposta = await request<RespostaDTO<OrdemServicoResponse>>(`/os/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function osDeletar(id: number): Promise<void> {
    await request(`/os/${id}`, { method: 'DELETE' });
}

/**
 * Muda a situação (regra 7 no backend): só o revisor conclui, a partir de Em revisão,
 * e a devolução para Em andamento exige ressalva.
 */
export async function osAlterarSituacao(id: number, situacaoId: number, ressalva?: string): Promise<OrdemServicoResponse> {
    const resposta = await request<RespostaDTO<OrdemServicoResponse>>(`/os/${id}/situacao`, {
        method: 'PUT',
        body: JSON.stringify({ situacaoId, ...(ressalva?.trim() && { ressalva: ressalva.trim() }) }),
    });
    return resposta.data;
}

/** Marca ou desmarca um item do checklist */
export async function osMarcarEtapa(id: number, itemId: number, concluida: boolean): Promise<ILinhaDoTempo> {
    const resposta = await request<RespostaDTO<ILinhaDoTempo>>(`/os/${id}/checklist/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify({ concluida }),
    });
    return resposta.data;
}
