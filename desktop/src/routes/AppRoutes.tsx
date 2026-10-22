import React from 'react';
import { APP_ROUTES, AppRouteKey } from './routes';
import Dashboard from '../pages/dashboard/Dashboard';

interface AppRoutesProps {
    currentRoute: string;
    onNavigate: (route: string) => void;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ currentRoute, onNavigate }) => {
    const routeDef = APP_ROUTES[currentRoute as AppRouteKey];

    if (routeDef) {
        const Component = routeDef.component;
        return <Component onNavigate={onNavigate} />;
    }

    // Rota padrão / fallback caso o identificador não seja encontrado
    return <Dashboard onNavigate={onNavigate} />;
};

export default AppRoutes;
