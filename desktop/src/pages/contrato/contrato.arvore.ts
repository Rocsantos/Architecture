import type { ITipoServicoResumo } from '../../services/catalogos.service';

/** Grupo do checklist: um tipo que não é filho de ninguém, com os filhos ativos (ADR 012) */
export interface NoTipo {
    tipo: ITipoServicoResumo;
    filhos: ITipoServicoResumo[];
}

const porTitulo = (a: ITipoServicoResumo, b: ITipoServicoResumo) => a.titulo.localeCompare(b.titulo, 'pt-BR');

/**
 * Monta a árvore do checklist a partir do catálogo: no topo, os tipos que não são filhos de ninguém;
 * abaixo de cada pai, os filhos. Um filho com vários pais aparece em cada grupo.
 */
export function montarArvoreTipos(tipos: ITipoServicoResumo[]): NoTipo[] {
    const porId = new Map(tipos.map(t => [t.id, t]));
    const saoFilhos = new Set(tipos.flatMap(t => t.filhosIds));
    return tipos
        .filter(t => !saoFilhos.has(t.id))
        .sort(porTitulo)
        .map(tipo => ({
            tipo,
            filhos: tipo.filhosIds
                .map(id => porId.get(id))
                .filter((f): f is ITipoServicoResumo => Boolean(f))
                .sort(porTitulo),
        }));
}

/**
 * Marca o pai com todos os filhos, ou desmarca o pai e os filhos dele.
 * Ao desmarcar, fica marcado o filho que também pende de outro pai marcado.
 */
export function alternarPai(marcados: number[], no: NoTipo, arvore: NoTipo[]): number[] {
    const idsDoGrupo = [no.tipo.id, ...no.filhos.map(f => f.id)];
    if (!marcados.includes(no.tipo.id)) {
        return [...marcados, ...idsDoGrupo.filter(id => !marcados.includes(id))];
    }
    const deOutroPai = new Set(
        arvore
            .filter(n => n.tipo.id !== no.tipo.id && marcados.includes(n.tipo.id))
            .flatMap(n => n.filhos.map(f => f.id)),
    );
    const remover = new Set(idsDoGrupo.filter(id => id === no.tipo.id || !deOutroPai.has(id)));
    return marcados.filter(id => !remover.has(id));
}

/** Marca ou desmarca um filho só. Um filho com vários pais é o mesmo serviço em todos os grupos. */
export const alternarFilho = (marcados: number[], id: number): number[] =>
    marcados.includes(id) ? marcados.filter(m => m !== id) : [...marcados, id];
