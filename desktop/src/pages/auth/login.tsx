import React, { useState, useEffect } from 'react';
import { useAuth } from '../../services/auth.context';
import { checkApiHealth, ApiError } from '../../services/api';
import { Alert } from '../../components/ui/Alert';
import { ThemeToggle } from '../../components/ui/ThemeToggle';

interface LoginPageProps {
    onSuccess?: () => void;
    onNavigate?: (view: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigate }) => {
    const { login } = useAuth();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [apiOnline, setApiOnline] = useState<boolean | null>(null);

    // Verifica a conectividade com o backend NestJS ao carregar
    useEffect(() => {
        let isMounted = true;
        checkApiHealth().then((healthy) => {
            if (isMounted) setApiOnline(healthy);
        });
        return () => {
            isMounted = false;
        };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);

        if (!username.trim()) {
            setErrorMessage('Por favor, informe o seu nome de usuário.');
            return;
        }

        if (!password) {
            setErrorMessage('Por favor, digite a sua senha.');
            return;
        }

        setIsSubmitting(true);

        try {
            await login({
                username: username.trim(),
                password,
            });

            // Usuário autenticado com sucesso
            if (onSuccess) {
                onSuccess();
            } else if (onNavigate) {
                onNavigate('dashboard');
            }
        } catch (error: any) {
            console.error('Falha de login:', error);
            if (error instanceof ApiError) {
                if (error.statusCode === 401) {
                    setErrorMessage('Credenciais inválidas. Verifique seu usuário e senha.');
                } else {
                    setErrorMessage(error.message);
                }
            } else {
                setErrorMessage(
                    'Não foi possível estabelecer contato com a API NestJS. Verifique se o container arch-backend está rodando na porta 3001.'
                );
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const fillDemoCredentials = () => {
        setUsername('arquiteto');
        setPassword('vitalPassword123');
        setErrorMessage(null);
    };

    return (
        <div className="login-screen-wrapper">
            {/* Cabeçalho superior com seleção de tema e status da API */}
            <header className="login-header-bar">
                <div className="api-health-badge">
                    <span
                        className={`status-dot ${
                            apiOnline === true ? 'online' : apiOnline === false ? 'offline' : 'checking'
                        }`}
                    />
                    <span className="status-text">
                        {apiOnline === true
                            ? 'Backend Conectado (3001)'
                            : apiOnline === false
                            ? 'Backend Inacessível'
                            : 'Verificando API...'}
                    </span>
                </div>

                <div className="login-theme-area">
                    <ThemeToggle compact />
                </div>
            </header>

            {/* Container Central com Card Glassmorphism */}
            <main className="login-main-container">
                <div className="login-glass-card">
                    {/* Logotipo / Marca da Arquitetura */}
                    <div className="login-brand-header">
                        <div className="brand-icon-box">
                            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 21h18"></path>
                                <path d="M5 21V7l8-4v18"></path>
                                <path d="M19 21V11l-6-4"></path>
                                <line x1="9" y1="9" x2="9" y2="9.01"></line>
                                <line x1="9" y1="13" x2="9" y2="13.01"></line>
                                <line x1="9" y1="17" x2="9" y2="17.01"></line>
                            </svg>
                        </div>
                        <h1 className="brand-title">Vital Arquitetura</h1>
                        <p className="brand-subtitle">Gestão Integrada de Escritório & Projetos</p>
                    </div>

                    {/* Mensagem de Erro / Alerta */}
                    {errorMessage && (
                        <div className="login-alert-wrapper">
                            <Alert type="error" onClose={() => setErrorMessage(null)}>
                                {errorMessage}
                            </Alert>
                        </div>
                    )}

                    {/* Formulário de Autenticação */}
                    <form className="login-form" onSubmit={handleSubmit} noValidate>
                        <div className="form-group">
                            <label htmlFor="login-username" className="form-label">
                                Usuário
                            </label>
                            <div className="input-group">
                                <span className="input-icon">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                        <circle cx="12" cy="7" r="4"></circle>
                                    </svg>
                                </span>
                                <input
                                    id="login-username"
                                    type="text"
                                    className="vital-input"
                                    placeholder="Ex: arquiteto ou admin"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    autoComplete="username"
                                    disabled={isSubmitting}
                                    autoFocus
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <div className="form-label-row">
                                <label htmlFor="login-password" className="form-label">
                                    Senha
                                </label>
                            </div>
                            <div className="input-group">
                                <span className="input-icon">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                                    </svg>
                                </span>
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    className="vital-input with-action"
                                    placeholder="Digite sua senha de acesso"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    disabled={isSubmitting}
                                    required
                                />
                                <button
                                    type="button"
                                    className="input-action-btn"
                                    onClick={() => setShowPassword(!showPassword)}
                                    title={showPassword ? 'Ocultar senha' : 'Ver senha'}
                                    tabIndex={-1}
                                >
                                    {showPassword ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                            <line x1="1" y1="1" x2="23" y2="23"></line>
                                        </svg>
                                    ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                            <circle cx="12" cy="12" r="3"></circle>
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="login-options-row">
                            <label className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                />
                                <span>Lembrar neste computador</span>
                            </label>
                        </div>

                        <button
                            id="login-submit-btn"
                            type="submit"
                            className="vital-btn vital-btn-primary login-btn"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <>
                                    <span className="spinner-icon" />
                                    <span>Autenticando...</span>
                                </>
                            ) : (
                                <>
                                    <span>Entrar no Sistema</span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                        <polyline points="12 5 19 12 12 19"></polyline>
                                    </svg>
                                </>
                            )}
                        </button>
                    </form>

                    {/* Dica / Auxiliar de credenciais de teste para praticidade */}
                    <div className="login-footer-hint">
                        <button
                            type="button"
                            className="demo-credential-chip"
                            onClick={fillDemoCredentials}
                            title="Preencher credenciais criadas no sistema"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="m18 15-6-6-6 6"/>
                            </svg>
                            <span>Preencher credenciais padrão (arquiteto)</span>
                        </button>
                    </div>
                </div>

                <div className="login-desktop-info">
                    <p>Arch Desktop v0.1 • Conexão Local Segura</p>
                </div>
            </main>
        </div>
    );
};
export default LoginPage;
