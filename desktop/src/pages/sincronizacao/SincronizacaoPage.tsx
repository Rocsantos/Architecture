import React from 'react';
import MainLayout from '../../components/layouts/MainLayout';

interface SincronizacaoPageProps {
    onNavigate?: (view: string) => void;
}

export const SincronizacaoPage: React.FC<SincronizacaoPageProps> = ({ onNavigate }) => {
    return (
        <MainLayout currentView="sincronizacao" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper">
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Sincronização & Rede</span>
                        <h1 className="welcome-title">Monitoramento de Volumes UNC</h1>
                    </div>
                </header>
                <div className="dashboard-panel-card">
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                        Status dos volumes de rede e agente de segundo plano operando no System Tray.
                    </p>
                    <button
                        type="button"
                        className="vital-btn vital-btn-primary"
                        onClick={() => onNavigate?.('dashboard')}
                    >
                        ← Voltar ao Início
                    </button>
                </div>
            </div>
        </MainLayout>
    );
};

export default SincronizacaoPage;
