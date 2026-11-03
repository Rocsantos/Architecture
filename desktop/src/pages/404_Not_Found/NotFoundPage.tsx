import { useLocation } from "react-router-dom";
import MainLayout from "../../components/layouts/MainLayout";
import { useAppNavigation } from "../../routes/useAppNavigation";

export function NotFoundPage() {
    const { pathname } = useLocation();
    const { navegar } = useAppNavigation();

    return (
        <MainLayout currentView=".">
            <div className="dashboard-content-wrapper">
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">🧭</div>
                    <h3>404 · Página não encontrada</h3>
                    <p>O endereço <code>{pathname}</code> não corresponde a nenhuma página do sistema.</p>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={() => navegar('dashboard')}>
                        Voltar ao Início
                    </button>
                </div>
            </div>
        </MainLayout>
    );
}

export default NotFoundPage;
