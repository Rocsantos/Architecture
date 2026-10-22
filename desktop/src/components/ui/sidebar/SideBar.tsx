import React, { useState, useCallback } from 'react';
import { useTheme } from '../../../services/theme.context';

import SideBarCliente from './SideBarCliente';
import SideBarServico from './SideBarServico';
import SideBarFooter from './SideBarFooter';

const SIDEBAR_COLLAPSED_KEY = 'vital_sidebar_collapsed';

interface SideBarProps {
    currentView?: string;
    onNavigate?: (view: string) => void;
}

export const SideBar: React.FC<SideBarProps> = ({
    currentView = 'dashboard',
    onNavigate,
}) => {
    const { resolvedTheme } = useTheme();

    const [collapsed, setCollapsed] = useState<boolean>(() => {
        const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
        return saved === 'true';
    });

    const toggleCollapsed = useCallback(() => {
        setCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
            return next;
        });
    }, []);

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
            id: 'servicos',
            label: 'Serviços',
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
                    <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
                </svg>
            ),
        },
    ];

    return (
        <div className="sidebar-wrapper" style={{ display: 'flex', height: '100vh' }}>
            {/* Primeira Barra Lateral (Original) */}
            <aside
                className={`vital-sidebar vital-sidebar--${resolvedTheme} ${collapsed ? 'vital-sidebar--collapsed' : ''}`}
                data-theme={resolvedTheme}
                aria-label="Navegação Principal"
                style={{ zIndex: 10 }}
            >
                {/* Logo / Marca no topo */}
                <div className="sidebar-brand">
                    <div className="sidebar-brand-icon">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 21h18"></path>
                            <path d="M5 21V7l8-4v18"></path>
                            <path d="M19 21V11l-6-4"></path>
                        </svg>
                    </div>
                    {!collapsed && (
                        <div className="sidebar-brand-text">
                            <span className="brand-name">Vital Arch</span>
                            <span className="brand-badge">Desktop</span>
                        </div>
                    )}
                </div>

                {/* Botão de colapsar */}
                <button
                    type="button"
                    className="sidebar-collapse-btn"
                    onClick={toggleCollapsed}
                    title={collapsed ? 'Expandir menu' : 'Recolher menu'}
                    aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
                >
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={`sidebar-collapse-icon ${collapsed ? 'sidebar-collapse-icon--rotated' : ''}`}
                    >
                        <polyline points="11 17 6 12 11 7"></polyline>
                        <polyline points="18 17 13 12 18 7"></polyline>
                    </svg>
                    {!collapsed && <span className="nav-label">Recolher</span>}
                </button>

                {/* Menu de navegação */}
                <nav className="sidebar-nav">
                    {!collapsed && <span className="sidebar-nav-title">Navegação</span>}
                    <ul className="sidebar-menu-list">
                        {menuItems.map((item) => {
                            const isClientesActive = item.id === 'clientes' && (currentView === 'clientes' || currentView === 'cadastrar-cliente' || currentView === 'listar-cliente');
                            const isServicosActive = item.id === 'servicos' && (currentView === 'servicos' || currentView === 'cadastrar-tipo-servico');
                            const isActive = currentView === item.id || isClientesActive || isServicosActive;
                            return (
                                <li key={item.id} className="sidebar-menu-item">
                                    <button
                                        type="button"
                                        className={`sidebar-nav-link ${isActive ? 'active' : ''}`}
                                        onClick={() => onNavigate?.(item.id)}
                                        title={collapsed ? item.label : undefined}
                                    >
                                        <span className="nav-icon">{item.icon}</span>
                                        {!collapsed && <span className="nav-label">{item.label}</span>}
                                        {isActive && !collapsed && <span className="nav-active-pip" />}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                {/* Rodapé da Barra Lateral com Perfil, Tema e Logout */}
                <SideBarFooter collapsed />
            </aside>

            {/* Segunda Barra Lateral (Abre se "Clientes" ou suas rotas estiverem ativas) */}
            {(currentView === 'clientes' || currentView === 'cadastrar-cliente' || currentView === 'listar-cliente') && (
                <SideBarCliente onNavigate={onNavigate} />
            )}
            {(currentView === 'servicos' || currentView === 'cadastrar-tipo-servico') && (
                <SideBarServico onNavigate={onNavigate} />
            )}
        </div>
    );
};

export default SideBar;
