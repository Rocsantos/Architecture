import React from 'react';
import { useAuth } from '../../services/auth.context';
import { ThemeToggle } from './ThemeToggle';

interface SideBarProps {
    currentView?: string;
    onNavigate?: (view: string) => void;
}

export const SideBar: React.FC<SideBarProps> = ({
    currentView = 'dashboard',
    onNavigate,
}) => {
    const { user, logout } = useAuth();

    const menuItems = [
        {
            id: 'dashboard',
            label: 'Início',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7"></rect>
                    <rect x="14" y="3" width="7" height="7"></rect>
                    <rect x="14" y="14" width="7" height="7"></rect>
                    <rect x="3" y="14" width="7" height="7"></rect>
                </svg>
            ),
        },
        {
            id: 'clientes',
            label: 'Clientes',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                </svg>
            ),
        },
        {
            id: 'projetos',
            label: 'Projetos',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                    <polyline points="2 17 12 22 22 17"></polyline>
                    <polyline points="2 12 12 17 22 12"></polyline>
                </svg>
            ),
        },
        {
            id: 'sincronizacao',
            label: 'Sincronização',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
                </svg>
            ),
        },
    ];

    return (
        <aside className="vital-sidebar" aria-label="Navegação Principal">
            {/* Logo / Marca no topo */}
            <div className="sidebar-brand">
                <div className="sidebar-brand-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 21h18"></path>
                        <path d="M5 21V7l8-4v18"></path>
                        <path d="M19 21V11l-6-4"></path>
                    </svg>
                </div>
                <div className="sidebar-brand-text">
                    <span className="brand-name">Vital Arch</span>
                    <span className="brand-badge">Desktop</span>
                </div>
            </div>

            {/* Menu de navegação */}
            <nav className="sidebar-nav">
                <span className="sidebar-nav-title">Navegação</span>
                <ul className="sidebar-menu-list">
                    {menuItems.map((item) => {
                        const isActive = currentView === item.id;
                        return (
                            <li key={item.id} className="sidebar-menu-item">
                                <button
                                    type="button"
                                    className={`sidebar-nav-link ${isActive ? 'active' : ''}`}
                                    onClick={() => onNavigate?.(item.id)}
                                >
                                    <span className="nav-icon">{item.icon}</span>
                                    <span className="nav-label">{item.label}</span>
                                    {isActive && <span className="nav-active-pip" />}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {/* Rodapé da Barra Lateral com Perfil, Tema e Logout */}
            <div className="sidebar-footer">
                <div className="sidebar-theme-container">
                    <span className="sidebar-section-subtitle">Aparência</span>
                    <ThemeToggle />
                </div>

                <div className="sidebar-user-card">
                    <div className="user-avatar-small">
                        {(user?.username?.[0] || 'U').toUpperCase()}
                    </div>
                    <div className="user-details-mini">
                        <span className="user-name-mini">{user?.username || 'Usuário'}</span>
                        <span className="user-role-mini">{user?.email || 'vital@arch.com'}</span>
                    </div>
                    <button
                        type="button"
                        className="sidebar-logout-btn"
                        onClick={logout}
                        title="Encerrar sessão"
                        aria-label="Sair"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                            <polyline points="16 17 21 12 16 7"></polyline>
                            <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                    </button>
                </div>
            </div>
        </aside>
    );
};
export default SideBar;
