import { request } from './api';

export interface IAuthLogin {
    username: string;
    password: string;
}

export interface IPermissao {
    id: number;
    name: string;
    desc?: string | null;
}

export interface IUser {
    id: string;
    username: string;
    email: string;
    permissaoId?: number | null;
    permissao?: IPermissao | null;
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
