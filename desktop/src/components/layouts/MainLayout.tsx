import React from 'react';
import { SideBar } from '../ui/sidebar/SideBar';
import { useAppNavigation } from '../../routes/useAppNavigation';

interface MainLayoutProps {
    children: React.ReactNode;
    currentView?: string;
    /** Opcional: sem ele, a navegação usa o React Router diretamente */
    onNavigate?: (view: string) => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
    children,
    currentView = 'dashboard',
    onNavigate,
}) => {
    const { navegar } = useAppNavigation();

    return (
        <div className="vital-app-layout">
            <SideBar currentView={currentView} onNavigate={onNavigate ?? navegar} />
            <main className="vital-main-content">
                <div className="vital-content-scroll">
                    {children}
                </div>
            </main>
        </div>
    );
};
export default MainLayout;
