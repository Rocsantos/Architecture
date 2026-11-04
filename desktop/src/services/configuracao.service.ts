import { invoke } from '@tauri-apps/api/core';
import { request } from './api';
import { authService, type IUser } from './auth.service';

export const PERMISSAO_ADMIN = 'ADMIN';

export type ChaveConfiguracao = 'CAMINHO_DOCUMENTOS';

export interface Configuracao {
    chave: ChaveConfiguracao;
    valor: string;
    atualizadoEm: string | null;
    atualizadoPor: string | null;
}

/** Indica se o usuário pode alterar as configurações da plataforma (a regra final é validada no backend) */
export function isAdmin(user: IUser | null | undefined): boolean {
    return user?.permissao?.name === PERMISSAO_ADMIN;
}

export async function buscarConfiguracao(chave: ChaveConfiguracao): Promise<Configuracao> {
    return request<Configuracao>(`/configuracao/${chave}`, { token: authService.getToken() });
}

export async function atualizarConfiguracao(chave: ChaveConfiguracao, valor: string): Promise<Configuracao> {
    return request<Configuracao>(`/configuracao/${chave}`, {
        method: 'PUT',
        token: authService.getToken(),
        body: JSON.stringify({ valor }),
    });
}

/** Caminho base (local ou UNC) onde os documentos dos clientes são armazenados */
export async function buscarCaminhoDocumentos(): Promise<string> {
    const config = await buscarConfiguracao('CAMINHO_DOCUMENTOS');
    return config.valor;
}

/** Verifica no lado Rust se o diretório existe e está acessível */
export async function verificarDiretorio(caminho: string): Promise<string> {
    return invoke<string>('verificar_diretorio', { caminho });
}
