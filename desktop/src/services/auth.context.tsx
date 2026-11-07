import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService, type IUser, type IAuthLogin } from './auth.service';
import { EVENTO_SESSAO_EXPIRADA } from './api';

interface AuthContextType {
    user: IUser | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (credentials: IAuthLogin) => Promise<void>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<IUser | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Restaura a sessão armazenada ao iniciar a aplicação
    useEffect(() => {
        try {
            const savedToken = authService.getToken();
            const savedUser = authService.getUser();

            if (savedToken && savedUser) {
                setToken(savedToken);
                setUser(savedUser);
                // O cargo pode ter mudado desde o último login. Se falhar, segue com a sessão salva;
                // token expirado é tratado pelo evento de sessão expirada.
                authService.atualizarUsuario().then(setUser).catch(() => undefined);
            }
        } catch (error) {
            console.error('Falha ao restaurar sessão anterior:', error);
            authService.logout();
        } finally {
            setIsLoading(false);
        }
    }, []);

    const login = useCallback(async (credentials: IAuthLogin) => {
        setIsLoading(true);
        try {
            const response = await authService.login(credentials);
            setToken(response.access_token);
            setUser(response.user);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(() => {
        authService.logout();
        setToken(null);
        setUser(null);
    }, []);

    // Token expirado ou recusado pelo backend: volta para o login
    useEffect(() => {
        window.addEventListener(EVENTO_SESSAO_EXPIRADA, logout);
        return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, logout);
    }, [logout]);

    const value: AuthContextType = {
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login,
        logout,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth deve ser utilizado dentro de um <AuthProvider>');
    }
    return context;
}
