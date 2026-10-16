export default function AbaCliente() {
    return (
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
    )
}