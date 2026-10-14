import React, { useState } from 'react';
import './App.css';
import { ThemeProvider } from './services/theme.context';
import { AuthProvider, useAuth } from './services/auth.context';
import { LoginPage } from './pages/auth/login';
import { MainLayout } from './components/layouts/MainLayout';
import { Dashboard } from './pages/dashboard/Dashboard';

const AppContent: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();
    const [currentView, setCurrentView] = useState<string>('dashboard');

    if (isLoading) {
        return (
            <div className="loading-splash-screen">
                <div className="loading-spinner-ring" />
                <span className="loading-text">Iniciando Vital Arquitetura...</span>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <LoginPage onSuccess={() => setCurrentView('dashboard')} />;
    }

    return (
        <MainLayout currentView={currentView} onNavigate={setCurrentView}>
            {currentView === 'dashboard' && (
                <Dashboard onNavigate={setCurrentView} />
            )}
            {currentView === 'clientes' && (
                <div className="dashboard-content-wrapper">
                    <header className="dashboard-topbar">
                        <div>
                            <span className="welcome-date">Módulo de Clientes</span>
                            <h1 className="welcome-title">Clientes do Escritório</h1>
                        </div>
                    </header>
                    <div className="dashboard-panel-card">
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                            Gerenciamento e cadastro de pessoas físicas e jurídicas integrado à API NestJS.
                        </p>
                        <button
                            type="button"
                            className="vital-btn vital-btn-primary"
                            onClick={() => setCurrentView('dashboard')}
                        >
                            ← Voltar ao Início
                        </button>
                    </div>
                </div>
            )}
            {currentView === 'projetos' && (
                <div className="dashboard-content-wrapper">
                    <header className="dashboard-topbar">
                        <div>
                            <span className="welcome-date">Projetos & Plantas</span>
                            <h1 className="welcome-title">Projetos Arquitetônicos</h1>
                        </div>
                    </header>
                    <div className="dashboard-panel-card">
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                            Projetos em andamento e acesso direto aos arquivos DWG e modelos BIM.
                        </p>
                        <button
                            type="button"
                            className="vital-btn vital-btn-primary"
                            onClick={() => setCurrentView('dashboard')}
                        >
                            ← Voltar ao Início
                        </button>
                    </div>
                </div>
            )}
            {currentView === 'sincronizacao' && (
                <div className="dashboard-content-wrapper">
                    <header className="dashboard-topbar">
                        <div>
                            <span className="welcome-date">Sincronização & Rede</span>
                            <h1 className="welcome-title">Monitoramento de Volumes UNC</h1>
                        </div>
                    </header>
                    <div className="dashboard-panel-card">
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                            Status dos volumes de rede e agente de segundo plano no System Tray.
                        </p>
                        <button
                            type="button"
                            className="vital-btn vital-btn-primary"
                            onClick={() => setCurrentView('dashboard')}
                        >
                            ← Voltar ao Início
                        </button>
                    </div>
                </div>
            )}
        </MainLayout>
    );
};

export function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <AppContent />
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
