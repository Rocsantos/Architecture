import React from 'react';
import { SideBar } from '../ui/sidebar/SideBar';

interface MainLayoutProps {
    children: React.ReactNode;
    currentView?: string;
    onNavigate?: (view: string) => void;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
    children,
    currentView = 'dashboard',
    onNavigate,
}) => {
    return (
        <div className="vital-app-layout">
            <SideBar currentView={currentView} onNavigate={onNavigate} />
            <main className="vital-main-content">
                <div className="vital-content-scroll">
                    {children}
                </div>
            </main>
        </div>
    );
};
export default MainLayout;
