/** Tipo de serviço marcado num contrato, com os ids dos pais no catálogo (`TipoServicoAssociado`) */
export interface TipoMarcado {
    id: number;
    titulo: string;
    paisIds: number[];
}

export interface TipoNaArvore<T extends TipoMarcado> {
    tipo: T;
    /** Pai marcado de onde o tipo pende. Nulo: tipo pai, tipo sem pai ou filho sem pai marcado */
    pai: T | null;
}

const porTitulo = (a: TipoMarcado, b: TipoMarcado) => a.titulo.localeCompare(b.titulo, 'pt-BR');

/**
 * Ordena os tipos marcados como no checklist em árvore (ADR 012): cada tipo sem pai marcado,
 * seguido dos filhos marcados. Um filho com vários pais marcados fica sob o primeiro pelo título.
 */
export function agruparTiposMarcados<T extends TipoMarcado>(tipos: T[]): TipoNaArvore<T>[] {
    const porId = new Map(tipos.map(t => [t.id, t]));
    const paiDe = (t: T): T | null =>
        t.paisIds
            .map(id => porId.get(id))
            .filter((p): p is T => Boolean(p) && p !== t)
            .sort(porTitulo)[0] ?? null;

    const resultado: TipoNaArvore<T>[] = [];
    const incluidos = new Set<number>();
    const incluir = (tipo: T, pai: T | null) => {
        if (incluidos.has(tipo.id)) return;
        incluidos.add(tipo.id);
        resultado.push({ tipo, pai });
    };

    for (const raiz of tipos.filter(t => !paiDe(t)).sort(porTitulo)) {
        incluir(raiz, null);
        for (const filho of tipos.filter(t => paiDe(t)?.id === raiz.id).sort(porTitulo)) {
            incluir(filho, raiz);
        }
    }
    // Árvore com mais de um nível (hoje o catálogo tem um): o que sobrou entra no fim, sob o próprio pai
    for (const tipo of [...tipos].sort(porTitulo)) incluir(tipo, paiDe(tipo));
    return resultado;
}

/**
 * Tipos que viram OS (regra 3): os marcados, menos os pais com algum filho marcado, que só agrupam.
 * Vale também para o pai cujo filho marcado aparece na árvore sob outro pai.
 */
export function tiposQueViramOs<T extends TipoMarcado>(arvore: TipoNaArvore<T>[]): TipoNaArvore<T>[] {
    const marcados = new Set(arvore.map(n => n.tipo.id));
    const paisComFilhoMarcado = new Set(arvore.flatMap(n => n.tipo.paisIds.filter(id => marcados.has(id) && id !== n.tipo.id)));
    return arvore.filter(n => !paisComFilhoMarcado.has(n.tipo.id));
}
