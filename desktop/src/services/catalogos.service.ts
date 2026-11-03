import { request } from './api';

// =========================================================================
// Catálogos usados nos formulários (usuários, situações, tipos de serviço).
// São listas pequenas: carregadas por completo e mantidas em cache na sessão.
// =========================================================================

export interface IUsuarioResumo {
    id: string;
    username: string;
    email: string;
}

export interface ISituacao {
    id: number;
    nome: string;
    /** Cor hexadecimal (#RRGGBB) */
    cor: string;
    ativo?: boolean;
}

export interface ITipoServicoResumo {
    id: number;
    titulo: string;
    descricao: string;
    ativo?: boolean;
}

interface RespostaPaginada {
    total: number;
    [chave: string]: unknown;
}

const TAMANHO_LOTE = 100;

/** Percorre todas as páginas de um endpoint paginado (`?pagina=&tamanho=`) */
async function buscarTodasPaginas<T>(endpoint: string, chaveLista: string): Promise<T[]> {
    const itens: T[] = [];
    for (let pagina = 1; ; pagina++) {
        const data = await request<RespostaPaginada>(`${endpoint}?pagina=${pagina}&tamanho=${TAMANHO_LOTE}`);
        const lote = (data[chaveLista] as T[] | undefined) ?? [];
        itens.push(...lote);
        if (lote.length === 0 || itens.length >= data.total) return itens;
    }
}

const cache = new Map<string, Promise<unknown[]>>();

function emCache<T>(chave: string, carregar: () => Promise<T[]>): Promise<T[]> {
    if (!cache.has(chave)) {
        // Falhas não ficam em cache, para permitir nova tentativa
        cache.set(chave, carregar().catch(err => {
            cache.delete(chave);
            throw err;
        }));
    }
    return cache.get(chave) as Promise<T[]>;
}

/** Invalida o cache de um catálogo (ou de todos), ex.: após cadastrar uma nova situação */
export function limparCacheCatalogos(chave?: 'usuarios' | 'situacoes' | 'tiposServico') {
    if (chave) cache.delete(chave);
    else cache.clear();
}

export function usuariosListar(): Promise<IUsuarioResumo[]> {
    return emCache('usuarios', async () => {
        const usuarios = await buscarTodasPaginas<IUsuarioResumo>('/usuario', 'usuarios');
        // A API devolve também permissão e equipe; mantém apenas o resumo
        return usuarios.map(({ id, username, email }) => ({ id, username, email }));
    });
}

export function situacoesListar(): Promise<ISituacao[]> {
    return emCache('situacoes', () => buscarTodasPaginas<ISituacao>('/situacao', 'situacoes'));
}

export function tiposServicoListar(): Promise<ITipoServicoResumo[]> {
    return emCache('tiposServico', async () => {
        const tipos = await buscarTodasPaginas<ITipoServicoResumo>('/tipo-servico', 'tiposServicos');
        return tipos
            .map(({ id, titulo, descricao, ativo }) => ({ id, titulo, descricao, ativo }))
            .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
    });
}
