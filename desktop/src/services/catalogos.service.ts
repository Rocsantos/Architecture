import { request, RespostaDTO } from './api';
import type { IFase } from './fases.service';

// =========================================================================
// Catálogos usados nos formulários (usuários, situações, tipos de serviço).
// São listas pequenas: carregadas por completo e mantidas em cache na sessão.
// =========================================================================

export interface IUsuarioResumo {
    id: string;
    username: string;
    email: string;
}

/** Categoria fixa da situação. A regra do revisor usa o código. */
export type CodigoCategoria = 'A_FAZER' | 'EM_ANDAMENTO' | 'EM_REVISAO' | 'CONCLUIDA' | 'ATRASADA';

export interface ICategoriaSituacao {
    id: number;
    codigo: CodigoCategoria;
    nome: string;
}

export interface ISituacao {
    id: number;
    nome: string;
    /** Cor hexadecimal (#RRGGBB) */
    cor: string;
    categoriaId: number;
    categoria: ICategoriaSituacao;
    ativo?: boolean;
}

/** Tag do catálogo (`backend/src/projeto/tag`). Marcada nas OS para filtrar as visões */
export interface ITag {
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
    /** Filhos ativos no catálogo (TipoServicoAssociado), para o checklist em árvore (ADR 012) */
    filhosIds: number[];
}

/** Tipo como vem em GET /tipo-servico, com os filhos */
interface TipoServicoCatalogo extends Omit<ITipoServicoResumo, 'filhosIds'> {
    associados?: { associado: { id: number; ativo: boolean } }[];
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

/** Percorre todas as páginas de um endpoint que responde em ResponseDTO */
async function buscarTodasPaginasDTO<T>(endpoint: string): Promise<T[]> {
    const itens: T[] = [];
    for (let pagina = 1; ; pagina++) {
        const resposta = await request<RespostaDTO<T[]>>(`${endpoint}?pagina=${pagina}&tamanho=${TAMANHO_LOTE}`);
        const lote = resposta.data ?? [];
        itens.push(...lote);
        if (lote.length === 0 || itens.length >= (resposta.total ?? 0)) return itens;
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
export function limparCacheCatalogos(chave?: 'usuarios' | 'situacoes' | 'tiposServico' | 'tags' | 'fases') {
    if (chave) cache.delete(chave);
    else cache.clear();
}

export function usuariosListar(): Promise<IUsuarioResumo[]> {
    return emCache('usuarios', async () => {
        const usuarios = await buscarTodasPaginas<IUsuarioResumo>('/usuario/resumo', 'usuarios');
        return usuarios;
    });
}

export function situacoesListar(): Promise<ISituacao[]> {
    return emCache('situacoes', () => buscarTodasPaginasDTO<ISituacao>('/situacao'));
}

/** Tags ativas, pelo nome */
export function tagsListar(): Promise<ITag[]> {
    return emCache('tags', () => buscarTodasPaginasDTO<ITag>('/tag'));
}

/** Fases ativas na ordem das colunas do fluxograma (ADR 013) */
export function fasesListar(): Promise<IFase[]> {
    return emCache('fases', () => buscarTodasPaginasDTO<IFase>('/fase'));
}

export function tiposServicoListar(): Promise<ITipoServicoResumo[]> {
    return emCache('tiposServico', async () => {
        const tipos = await buscarTodasPaginas<TipoServicoCatalogo>('/tipo-servico', 'tiposServicos');
        return tipos
            .map(({ id, titulo, descricao, ativo, associados }) => ({
                id,
                titulo,
                descricao,
                ativo,
                filhosIds: (associados ?? []).filter(a => a.associado.ativo).map(a => a.associado.id),
            }))
            .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
    });
}
