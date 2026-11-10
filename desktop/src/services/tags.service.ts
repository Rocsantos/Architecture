import { request, RespostaDTO } from './api';
import { ITag, limparCacheCatalogos } from './catalogos.service';

// Catálogo de tags (`backend/src/projeto/tag`). A consulta é aberta; criar, editar e desativar exigem a entidade TAG.
// Marcar tags numa OS fica em `osAlterarTags` (ordensServico.service.ts).

export interface TagPayload {
    nome: string;
    /** Cor hexadecimal (#RRGGBB) */
    cor: string;
}

export interface TagsLista {
    tags: ITag[];
    total: number;
}

/** Tags ativas com paginação, pelo nome. `nome` busca por parte do nome */
export async function tagBuscarTodos(pagina: number = 1, tamanho: number = 20, nome?: string): Promise<TagsLista> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (nome?.trim()) params.set('nome', nome.trim());
    const resposta = await request<RespostaDTO<ITag[]>>(`/tag?${params}`);
    return { tags: resposta.data ?? [], total: resposta.total ?? 0 };
}

/** Cadastra a tag. Uma tag desativada com o mesmo nome é reativada com a cor nova */
export async function tagCadastrar(data: TagPayload): Promise<ITag> {
    const resposta = await request<RespostaDTO<ITag>>('/tag', { method: 'POST', body: JSON.stringify(data) });
    limparCacheCatalogos('tags');
    return resposta.data;
}

export async function tagAtualizar(id: number, data: Partial<TagPayload>): Promise<ITag> {
    const resposta = await request<RespostaDTO<ITag>>(`/tag/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    limparCacheCatalogos('tags');
    return resposta.data;
}

/** Desativa a tag. Ela some das OS e volta se for cadastrada de novo com o mesmo nome */
export async function tagDeletar(id: number): Promise<void> {
    await request(`/tag/${id}`, { method: 'DELETE' });
    limparCacheCatalogos('tags');
}
