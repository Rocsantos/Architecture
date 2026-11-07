import { request } from './api';
import type { ICargoUsuario, IPermissao } from './auth.service';

/** Formato de resposta do módulo de cargos (ResponseDTO do backend) */
interface RespostaDTO<T> {
    status: number;
    message: string;
    data: T;
    page?: number;
    size?: number;
    total?: number;
}

export interface CargoResponse extends ICargoUsuario {
    descricao: string | null;
    _count?: { usuarios: number };
}

export interface CargoPermissaoPayload {
    permissaoId: number;
    ver: boolean;
    criar: boolean;
    editar: boolean;
    excluir: boolean;
}

export interface CargoPayload {
    nome: string;
    descricao: string | null;
    permissoes: CargoPermissaoPayload[];
}

export interface CargosLista {
    cargos: CargoResponse[];
    total: number;
}

/** Catálogo de permissões: as linhas do checklist */
export async function permissoesListar(): Promise<IPermissao[]> {
    const resposta = await request<RespostaDTO<IPermissao[]>>('/cargo/permissoes');
    return resposta.data ?? [];
}

export async function cargoBuscarTodos(pagina: number = 1, tamanho: number = 15): Promise<CargosLista> {
    const resposta = await request<RespostaDTO<CargoResponse[]>>(`/cargo?pagina=${pagina}&tamanho=${tamanho}`);
    return { cargos: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function cargoBuscarPorId(id: number): Promise<CargoResponse> {
    const resposta = await request<RespostaDTO<CargoResponse>>(`/cargo/${id}`);
    return resposta.data;
}

export async function cargoCadastrar(data: CargoPayload): Promise<CargoResponse> {
    const resposta = await request<RespostaDTO<CargoResponse>>('/cargo', {
        method: 'POST',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function cargoAtualizar(id: number, data: CargoPayload): Promise<CargoResponse> {
    const resposta = await request<RespostaDTO<CargoResponse>>(`/cargo/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    return resposta.data;
}

export async function cargoDeletar(id: number): Promise<void> {
    await request(`/cargo/${id}`, { method: 'DELETE' });
}
