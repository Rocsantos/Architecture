import React from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { APP_ROUTES, RouteDefinition } from './routes';
import { useAppNavigation } from './useAppNavigation';
import { useAuth } from '../services/auth.context';
import LoginPage from '../pages/auth/login';
import NotFoundPage from '../pages/404_Not_Found/NotFoundPage';

/** Estado enviado ao /login para voltar à página solicitada após autenticar */
interface EstadoLogin {
    from?: string;
}

const TelaCarregando: React.FC = () => (
    <div className="loading-splash-screen">
        <div className="loading-spinner-ring" />
        <span className="loading-text">Iniciando Vital Arquitetura...</span>
    </div>
);

/** Exige sessão autenticada; caso contrário, redireciona ao login guardando o destino */
const RotaProtegida: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) return <TelaCarregando />;
    if (!isAuthenticated) {
        const estado: EstadoLogin = { from: location.pathname + location.search };
        return <Navigate to={APP_ROUTES.login.path} replace state={estado} />;
    }
    return <Outlet />;
};

const RotaLogin: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const destino = (location.state as EstadoLogin | null)?.from || APP_ROUTES.dashboard.path;

    if (isLoading) return <TelaCarregando />;
    if (isAuthenticated) return <Navigate to={destino} replace />;
    return <LoginPage onSuccess={() => navigate(destino, { replace: true })} />;
};

/** Renderiza a página da rota repassando `onNavigate` baseado no React Router */
const PaginaRota: React.FC<{ rota: RouteDefinition }> = ({ rota }) => {
    const { navegar } = useAppNavigation();
    const Component = rota.component;
    // A key força remontar ao trocar de rota, mesmo quando duas rotas usam o mesmo
    // componente (ex.: editar-contrato → detalhe-contrato), evitando reaproveitar estado
    return <Component key={rota.key} onNavigate={navegar} />;
};

const rotasProtegidas = Object.values(APP_ROUTES).filter(rota => !rota.publica);

/*
 * HashRouter (URLs como `#/clientes`): o app roda empacotado no Tauri, onde não há
 * servidor para devolver o index.html em caminhos profundos ao recarregar a página.
 */
export const AppRoutes: React.FC = () => (
    <HashRouter>
        <Routes>
            <Route path={APP_ROUTES.login.path} element={<RotaLogin />} />
            <Route element={<RotaProtegida />}>
                {rotasProtegidas.map(rota => (
                    <Route key={rota.key} path={rota.path} element={<PaginaRota rota={rota} />} />
                ))}
                <Route path="*" element={<NotFoundPage />} />
            </Route>
        </Routes>
    </HashRouter>
);

export default AppRoutes;
