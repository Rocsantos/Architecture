import React from 'react';
import { useAuth } from '../../services/auth.context';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import MainLayout from '../../components/layouts/MainLayout';
import { pode } from '../../services/permissoes.service';
import { PainelFluxoProjeto } from './components/PainelFluxoProjeto';
import { PainelPrazos } from './components/PainelPrazos';

interface DashboardProps {
    onNavigate?: (view: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
    const { user } = useAuth();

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

                {/* Prazos das OS (ADR 009) */}
                <PainelPrazos onNavigate={onNavigate} />

                {/* Fluxograma de um projeto, só para consulta (ADR 013) */}
                {pode(user, 'PROJETO', 'ver') && <PainelFluxoProjeto onNavigate={onNavigate} />}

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
            </div>
        </MainLayout>
    );
};
export default Dashboard;
