import type { IFase } from '../../services/fases.service';

/** Medidas do fluxograma, em pixels do canvas (o zoom do React Flow escala tudo) */
export const MEDIDAS = {
    larguraColuna: 260,
    espacoColunas: 32,
    alturaCabecalho: 52,
    margemCard: 16,
    alturaCard: 104,
    espacoCards: 14,
} as const;

/** Card do fluxograma: uma etapa do template ou da linha do tempo do projeto */
export interface CardFluxo {
    id: number;
    faseId: number | null;
    ordem: number;
}

/** Coluna do fluxograma. `id` nulo: cards sem fase (criados antes das fases) */
export interface ColunaFluxo {
    id: number | null;
    nome: string;
}

/**
 * Colunas na ordem das fases. Com `todas`, mostra também as fases sem card (para soltar cards nelas).
 * Cards sem fase ganham a coluna "Sem fase" no começo.
 */
export function colunasDoFluxo(fases: IFase[], cards: CardFluxo[], todas: boolean): ColunaFluxo[] {
    const usadas = new Set(cards.map(c => c.faseId));
    const colunas: ColunaFluxo[] = fases
        .filter(f => usadas.has(f.id) || (todas && f.ativo))
        .map(f => ({ id: f.id, nome: f.ativo ? f.nome : `${f.nome} (desativada)` }));
    return usadas.has(null) ? [{ id: null, nome: 'Sem fase' }, ...colunas] : colunas;
}

const porOrdem = (a: CardFluxo, b: CardFluxo) => a.ordem - b.ordem || a.id - b.id;

export const xDaColuna = (indice: number) => indice * (MEDIDAS.larguraColuna + MEDIDAS.espacoColunas);

const yDaPosicao = (indice: number) => MEDIDAS.alturaCabecalho + indice * (MEDIDAS.alturaCard + MEDIDAS.espacoCards);

/** Posição de cada card no canvas: coluna pela fase, linha pela ordem dentro da coluna */
export function posicoesDosCards(cards: CardFluxo[], colunas: ColunaFluxo[]): Map<number, { x: number; y: number }> {
    const posicoes = new Map<number, { x: number; y: number }>();
    colunas.forEach((coluna, indice) => {
        cards
            .filter(c => c.faseId === coluna.id)
            .sort(porOrdem)
            .forEach((card, linha) => posicoes.set(card.id, { x: xDaColuna(indice) + MEDIDAS.margemCard, y: yDaPosicao(linha) }));
    });
    return posicoes;
}

/** Altura das colunas, para caber a mais cheia e um espaço livre para soltar */
export function alturaDasColunas(cards: CardFluxo[], colunas: ColunaFluxo[]): number {
    const maior = Math.max(1, ...colunas.map(col => cards.filter(c => c.faseId === col.id).length));
    return yDaPosicao(maior + 1);
}

/**
 * Card solto no ponto (x, y) do canvas: a coluna sai do centro do card e a posição, de quantos
 * cards da coluna ficam acima. Devolve os cards com fase e ordem refeitas, ou `null` se o card
 * caiu na coluna "Sem fase", que não recebe cards.
 */
export function soltarCard<T extends CardFluxo>(cards: T[], colunas: ColunaFluxo[], id: number, x: number, y: number): T[] | null {
    const movido = cards.find(c => c.id === id);
    if (!movido || colunas.length === 0) return null;
    const centroX = x + (MEDIDAS.larguraColuna - 2 * MEDIDAS.margemCard) / 2;
    const indice = Math.min(colunas.length - 1, Math.max(0, Math.floor(centroX / (MEDIDAS.larguraColuna + MEDIDAS.espacoColunas))));
    const destino = colunas[indice];
    if (destino.id === null) return null;

    const centroY = y + MEDIDAS.alturaCard / 2;
    const posicoes = posicoesDosCards(cards, colunas);
    const naColuna = cards.filter(c => c.faseId === destino.id && c.id !== id).sort(porOrdem);
    const acima = naColuna.filter(c => (posicoes.get(c.id)?.y ?? 0) + MEDIDAS.alturaCard / 2 < centroY).length;
    naColuna.splice(acima, 0, movido);

    // Renumera a coluna de destino e a de origem
    const novaOrdem = new Map<number, { faseId: number | null; ordem: number }>();
    naColuna.forEach((c, i) => novaOrdem.set(c.id, { faseId: destino.id, ordem: i + 1 }));
    if (movido.faseId !== destino.id) {
        cards.filter(c => c.faseId === movido.faseId && c.id !== id).sort(porOrdem)
            .forEach((c, i) => novaOrdem.set(c.id, { faseId: c.faseId, ordem: i + 1 }));
    }
    return cards.map(c => (novaOrdem.has(c.id) ? { ...c, ...novaOrdem.get(c.id) } : c));
}
