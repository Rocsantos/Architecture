import MainLayout from '../../components/layouts/MainLayout';
import { useAuth } from '../../services/auth.context';
import { pode } from '../../services/permissoes.service';

interface AbaServicoProps {
    onNavigate?: (view: string) => void;
}

export default function AbaServico({ onNavigate }: AbaServicoProps) {
    const { user } = useAuth();

    return (
        <MainLayout currentView="servicos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper">
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos</span>
                        <h1 className="welcome-title">Serviços Arquitetônicos</h1>
                    </div>
                    <div className="cliente-header-acoes">
                        {pode(user, 'TIPO_SERVICO', 'criar') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-secondary"
                                onClick={() => onNavigate?.('cadastrar-tipo-servico')}
                            >
                                + Cadastrar Tipo de Serviço
                            </button>
                        )}
                        {pode(user, 'OS', 'ver') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-secondary"
                                onClick={() => onNavigate?.('listar-os')}
                            >
                                📋 Ordens de Serviço
                            </button>
                        )}
                        {pode(user, 'PROJETO', 'ver') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-primary"
                                onClick={() => onNavigate?.('projetos')}
                            >
                                🏗️ Projetos
                            </button>
                        )}
                    </div>
                </header>
                <div className="dashboard-panel-card">
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                        Serviços em andamento e acesso direto aos arquivos DWG e modelos BIM.
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button
                            type="button"
                            className="vital-btn"
                            style={{
                                background: 'var(--bg-surface-elevated)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-primary)'
                            }}
                            onClick={() => onNavigate?.('dashboard')}
                        >
                            ← Voltar ao Início
                        </button>
                    </div>
                </div>
            </div>
        </MainLayout>
    );
}
