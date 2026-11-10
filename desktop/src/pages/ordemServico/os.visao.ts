import type { CodigoCategoria } from '../../services/catalogos.service';
import { categoriaDaOs, OrdensServicoFiltros, OrdemServicoResponse, PapelOS } from '../../services/ordensServico.service';
import { hojeInputDate, paraInputDate } from '../../utils/formatters';

// Estado dos filtros das visões (Gantt, linha do tempo, Kanban e painel) e conversão para `GET /os`.

export interface FiltrosVisao {
    projetoId: number | null;
    /** Vazio: todos os usuários */
    usuarioId: string;
    /** Vazio: responsável ou revisor */
    papel: '' | PapelOS;
    situacaoIds: number[];
    tagIds: number[];
    /** yyyy-mm-dd; vazio: sem limite */
    de: string;
    ate: string;
}

export const FILTROS_VAZIOS: FiltrosVisao = {
    projetoId: null,
    usuarioId: '',
    papel: '',
    situacaoIds: [],
    tagIds: [],
    de: '',
    ate: '',
};

export const filtrosParaApi = (filtros: FiltrosVisao): OrdensServicoFiltros => ({
    projetoId: filtros.projetoId ?? undefined,
    usuarioId: filtros.usuarioId || undefined,
    papel: filtros.papel || undefined,
    situacaoIds: filtros.situacaoIds,
    tagIds: filtros.tagIds,
    de: filtros.de || undefined,
    ate: filtros.ate || undefined,
});

/** Liga ou desliga um id numa lista de filtro */
export const alternarId = (lista: number[], id: number): number[] =>
    lista.includes(id) ? lista.filter(item => item !== id) : [...lista, id];

/** Aplica no navegador os filtros de situação e tag, para listas já carregadas (ex.: OS do projeto) */
export const passaNosFiltros = (os: OrdemServicoResponse, filtros: Pick<FiltrosVisao, 'situacaoIds' | 'tagIds'>): boolean =>
    (!filtros.situacaoIds.length || (os.situacaoId !== null && filtros.situacaoIds.includes(os.situacaoId))) &&
    (!filtros.tagIds.length || os.tags.some(vinculo => filtros.tagIds.includes(vinculo.tagId)));

/**
 * OS aberta com o prazo vencido. É o mesmo cálculo do painel de prazos no backend:
 * só visual, porque o sistema não muda a situação sozinho (regra 6).
 */
export const vencidaAberta = (os: OrdemServicoResponse): boolean =>
    categoriaDaOs(os) !== 'CONCLUIDA' && paraInputDate(os.dataPrazo) < hojeInputDate();

/** Classe CSS de cada categoria, usada nas cores fixas do painel e do Kanban */
export const CLASSE_CATEGORIA: Record<CodigoCategoria, string> = {
    A_FAZER: 'is-a-fazer',
    EM_ANDAMENTO: 'is-em-andamento',
    EM_REVISAO: 'is-em-revisao',
    CONCLUIDA: 'is-concluida',
    ATRASADA: 'is-atrasada',
};
