import { request } from './api';

export interface IAuthLogin {
    username: string;
    password: string;
}

/** Item do catálogo de permissões */
export interface IPermissao {
    id: number;
    entidade: string;
    nome: string;
    descricao?: string | null;
}

/** O que um cargo pode fazer em uma permissão do catálogo */
export interface ICargoPermissao {
    permissaoId: number;
    ver: boolean;
    criar: boolean;
    editar: boolean;
    excluir: boolean;
    permissao: IPermissao;
}

export interface ICargoUsuario {
    id: number;
    nome: string;
    permissoes: ICargoPermissao[];
}

export interface IUser {
    id: string;
    username: string;
    email: string;
    cargoId?: number | null;
    cargo?: ICargoUsuario | null;
    equipeId?: number | null;
    criadoEm?: string;
    atualizadoEm?: string;
}

export interface IAuthResponse {
    access_token: string;
    user: IUser;
}

const STORAGE_KEY_TOKEN = 'vital_auth_token';
const STORAGE_KEY_USER = 'vital_auth_user';

export const authService = {
    /**
     * Envia as credenciais para o endpoint /auth/login da API NestJS
     */
    async login(credentials: IAuthLogin): Promise<IAuthResponse> {
        const response = await request<IAuthResponse>('/auth/login', {
            method: 'POST',
            token: null,
            body: JSON.stringify({
                username: credentials.username.trim(),
                password: credentials.password,
            }),
        });

        if (response?.access_token) {
            this.setSession(response.access_token, response.user);
        }

        return response;
    },

    /** Busca o usuário logado no backend e atualiza a sessão salva, com o cargo atual */
    async atualizarUsuario(): Promise<IUser> {
        const user = await request<IUser>('/auth/me');
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
        return user;
    },

    setSession(token: string, user: IUser): void {
        localStorage.setItem(STORAGE_KEY_TOKEN, token);
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    },

    getToken(): string | null {
        return localStorage.getItem(STORAGE_KEY_TOKEN);
    },

    getUser(): IUser | null {
        const stored = localStorage.getItem(STORAGE_KEY_USER);
        if (!stored) return null;
        try {
            return JSON.parse(stored) as IUser;
        } catch {
            return null;
        }
    },

    logout(): void {
        localStorage.removeItem(STORAGE_KEY_TOKEN);
        localStorage.removeItem(STORAGE_KEY_USER);
    },

    hasSession(): boolean {
        return Boolean(this.getToken() && this.getUser());
    },
};
