import { request } from './api';
import { limparCacheCatalogos } from './catalogos.service';

export interface UsuarioResponse {
    id: string;
    username: string;
    email: string;
    ativo: boolean;
    cargoId: number | null;
    cargo?: { id: number; nome: string } | null;
}

export interface UsuarioPayload {
    username: string;
    email: string;
    /** Na edição, ausente mantém a senha atual */
    password?: string;
    /** Ausente mantém o cargo atual; nulo deixa o usuário sem cargo */
    cargoId?: number | null;
}

export interface UsuariosLista {
    usuarios: UsuarioResponse[];
    total: number;
}

export async function usuarioBuscarTodos(pagina: number = 1, tamanho: number = 15): Promise<UsuariosLista> {
    const resposta = await request<UsuariosLista>(`/usuario?pagina=${pagina}&tamanho=${tamanho}`);
    return { usuarios: resposta.usuarios ?? [], total: resposta.total ?? 0 };
}

export async function usuarioBuscarPorId(id: string): Promise<UsuarioResponse> {
    return request<UsuarioResponse>(`/usuario/${id}`);
}

// Toda alteração limpa o cache da lista de usuários dos formulários de OS

export async function usuarioCadastrar(data: UsuarioPayload): Promise<UsuarioResponse> {
    const usuario = await request<UsuarioResponse>('/usuario', { method: 'POST', body: JSON.stringify(data) });
    limparCacheCatalogos('usuarios');
    return usuario;
}

export async function usuarioAtualizar(id: string, data: Partial<UsuarioPayload>): Promise<UsuarioResponse> {
    const usuario = await request<UsuarioResponse>(`/usuario/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    limparCacheCatalogos('usuarios');
    return usuario;
}

export async function usuarioDeletar(id: string): Promise<void> {
    await request(`/usuario/${id}`, { method: 'DELETE' });
    limparCacheCatalogos('usuarios');
}

export async function usuarioReativar(id: string): Promise<void> {
    await request(`/usuario/${id}/reativar`, { method: 'PUT' });
    limparCacheCatalogos('usuarios');
}
