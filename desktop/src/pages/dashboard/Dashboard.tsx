import React from 'react';
import { useAuth } from '../../services/auth.context';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import MainLayout from '../../components/layouts/MainLayout';

interface DashboardProps {
    onNavigate?: (view: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
    const { user, logout } = useAuth();

    const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(new Date());

    return (
        <MainLayout currentView="dashboard" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper">
                {/* Topbar do Dashboard */}
                <header className="dashboard-topbar">
                    <div className="dashboard-welcome">
                        <span className="welcome-date">{todayFormatted}</span>
                        <h1 className="welcome-title">
                        Olá, <span className="highlight-user">{user?.username || 'Arquiteto'}</span>!
                    </h1>
                    <p className="welcome-subtitle">
                        Painel de Controle e Gestão Integrada do Escritório
                    </p>
                </div>

                <div className="dashboard-topbar-actions">
                    <div className="system-tray-indicator" title="O aplicativo está rodando continuamente no System Tray">
                        <span className="tray-pulse-dot" />
                        <span>System Tray Ativo</span>
                    </div>

                    <ThemeToggle compact />

                    <div className="user-badge-menu">
                        <div className="user-avatar-circle">
                            {(user?.username?.[0] || 'A').toUpperCase()}
                        </div>
                        <div className="user-info-text">
                            <span className="user-name">{user?.username}</span>
                            <span className="user-role">{user?.email || 'vital@arch.com'}</span>
                        </div>
                    </div>
                </div>
            </header>

            {/* Grid de Métricas / KPIs */}
            <section className="metrics-grid">
                <div className="metric-card">
                    <div className="metric-icon-box blue">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                        </svg>
                    </div>
                    <div className="metric-data">
                        <span className="metric-label">Projetos em Andamento</span>
                        <h2 className="metric-value">14</h2>
                        <span className="metric-trend positive">+2 novos este mês</span>
                    </div>
                </div>

                <div className="metric-card">
                    <div className="metric-icon-box emerald">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                            <circle cx="9" cy="7" r="4"></circle>
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                        </svg>
                    </div>
                    <div className="metric-data">
                        <span className="metric-label">Clientes Cadastrados</span>
                        <h2 className="metric-value">48</h2>
                        <span className="metric-trend positive">100% sincronizados</span>
                    </div>
                </div>

                <div className="metric-card">
                    <div className="metric-icon-box amber">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="16 18 22 12 16 6"></polyline>
                            <polyline points="8 6 2 12 8 18"></polyline>
                        </svg>
                    </div>
                    <div className="metric-data">
                        <span className="metric-label">Plantas & Arquivos BIM</span>
                        <h2 className="metric-value">256</h2>
                        <span className="metric-trend neutral">Armazenamento em rede</span>
                    </div>
                </div>

                <div className="metric-card">
                    <div className="metric-icon-box purple">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
                            <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
                            <line x1="6" y1="6" x2="6.01" y2="6"></line>
                            <line x1="6" y1="18" x2="6.01" y2="18"></line>
                        </svg>
                    </div>
                    <div className="metric-data">
                        <span className="metric-label">API NestJS (3001)</span>
                        <h2 className="metric-value status-online">Conectada</h2>
                        <span className="metric-trend positive">Latência &lt; 5ms</span>
                    </div>
                </div>
            </section>

            {/* Ações Rápidas */}
            <section className="quick-actions-section">
                <h3 className="section-title">Ações Rápidas do Escritório</h3>
                <div className="quick-actions-grid">
                    <button
                        type="button"
                        className="action-button-card"
                        onClick={() => onNavigate?.('clientes')}
                    >
                        <div className="action-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                <circle cx="8.5" cy="7" r="4"></circle>
                                <line x1="20" y1="8" x2="20" y2="14"></line>
                                <line x1="23" y1="11" x2="17" y2="11"></line>
                            </svg>
                        </div>
                        <div className="action-label-box">
                            <span className="action-title">Novo Cliente</span>
                            <span className="action-desc">Cadastrar pessoa física ou jurídica</span>
                        </div>
                    </button>

                    <button
                        type="button"
                        className="action-button-card"
                        onClick={() => onNavigate?.('projetos')}
                    >
                        <div className="action-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                <polyline points="14 2 14 8 20 8"></polyline>
                                <line x1="12" y1="18" x2="12" y2="12"></line>
                                <line x1="9" y1="15" x2="15" y2="15"></line>
                            </svg>
                        </div>
                        <div className="action-label-box">
                            <span className="action-title">Novo Projeto</span>
                            <span className="action-desc">Iniciar pasta e cronograma</span>
                        </div>
                    </button>

                    <button
                        type="button"
                        className="action-button-card"
                        onClick={() => alert('Varredura de rede UNC iniciada no Core Rust via Tauri Commands.')}
                    >
                        <div className="action-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="2" y1="12" x2="22" y2="12"></line>
                                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                            </svg>
                        </div>
                        <div className="action-label-box">
                            <span className="action-title">Rede UNC</span>
                            <span className="action-desc">Sincronizar volumes compartilhados</span>
                        </div>
                    </button>
                </div>
            </section>

            {/* Projetos Recentes & Status do Agente Desktop */}
            <div className="dashboard-columns">
                <section className="dashboard-panel-card">
                    <div className="panel-header">
                        <h3 className="section-title">Plantas & Projetos Recentes</h3>
                        <span className="badge-count">3 atualizados</span>
                    </div>

                    <div className="projects-list">
                        <div className="project-item">
                            <div className="project-blueprint-icon">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                                    <polyline points="2 17 12 22 22 17"></polyline>
                                    <polyline points="2 12 12 17 22 12"></polyline>
                                </svg>
                            </div>
                            <div className="project-details">
                                <span className="project-name">Residencial Jardins — Planta Executiva R04</span>
                                <span className="project-sub">Modificado há 18 minutos • DWG 14.8 MB</span>
                            </div>
                            <span className="status-tag status-active">Em Aprovação</span>
                        </div>

                        <div className="project-item">
                            <div className="project-blueprint-icon">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                                    <polyline points="2 17 12 22 22 17"></polyline>
                                    <polyline points="2 12 12 17 22 12"></polyline>
                                </svg>
                            </div>
                            <div className="project-details">
                                <span className="project-name">Edifício Horizon Corporate — Modelo BIM IFC</span>
                                <span className="project-sub">Sincronizado há 1 hora • Servidor \\arch-nas\plantas</span>
                            </div>
                            <span className="status-tag status-synced">Sincronizado</span>
                        </div>

                        <div className="project-item">
                            <div className="project-blueprint-icon">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                                    <polyline points="2 17 12 22 22 17"></polyline>
                                    <polyline points="2 12 12 17 22 12"></polyline>
                                </svg>
                            </div>
                            <div className="project-details">
                                <span className="project-name">Clínica Médica Harmony — Layout de Interiores</span>
                                <span className="project-sub">Modificado há 3 horas • PDF 4.2 MB</span>
                            </div>
                            <span className="status-tag status-active">Revisão</span>
                        </div>
                    </div>
                </section>

                <section className="dashboard-panel-card tray-info-card">
                    <div className="panel-header">
                        <h3 className="section-title">Agente Nativo & Segundo Plano</h3>
                    </div>
                    <div className="tray-info-body">
                        <div className="tray-icon-large">
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path>
                            </svg>
                        </div>
                        <h4>Execução em Background Operante</h4>
                        <p>
                            Ao fechar esta janela, o aplicativo não será finalizado. Ele continua
                            residente no <strong>System Tray</strong> do Windows monitorando
                            pastas e sincronizações de arquivos com o escritório.
                        </p>
                        <div className="session-card-footer">
                            <span className="token-status">Sessão JWT Ativa</span>
                            <button
                                type="button"
                                className="logout-btn-subtle"
                                onClick={logout}
                                title="Encerrar sessão"
                            >
                                Sair da Conta
                            </button>
                        </div>
                    </div>
                </section>
            </div>
        </div>
        </MainLayout>
    );
};
export default Dashboard;
