import React, { useState, useCallback } from 'react';
import { useAuth } from '../../../services/auth.context';
import { pode } from '../../../services/permissoes.service';
import { useTheme } from '../../../services/theme.context';

import SideBarCliente from './SideBarCliente';
import SideBarServico from './SideBarServico';
import SideBarContrato from './SideBarContrato';
import SideBarFooter from './SideBarFooter';

const SIDEBAR_COLLAPSED_KEY = 'vital_sidebar_collapsed';
const SUBPANEL_AUTO_COLLAPSE_KEY = 'vital_subpanel_auto_collapse';

/** Rotas que pertencem a cada grupo com segundo painel */
const SUBPANEL_GROUPS = {
    clientes: ['clientes', 'cadastrar-cliente', 'listar-cliente', 'editar-cliente', 'leads'],
    servicos: [
        'servicos', 'cadastrar-tipo-servico', 'listar-os', 'cadastrar-os', 'editar-os', 'etapas',
        'projetos', 'detalhe-projeto', 'editar-projeto', 'cadastrar-projeto',
        'linha-do-tempo', 'kanban-os', 'tags',
    ],
    contratos: [
        'contratos', 'cadastrar-contrato', 'detalhe-contrato', 'editar-contrato',
        'modelos-contrato', 'cadastrar-modelo-contrato', 'editar-modelo-contrato',
    ],
} as const;

type SubPanelGroup = keyof typeof SUBPANEL_GROUPS;

function getSubPanelGroup(view: string): SubPanelGroup | null {
    for (const [group, views] of Object.entries(SUBPANEL_GROUPS)) {
        if ((views as readonly string[]).includes(view)) return group as SubPanelGroup;
    }
    return null;
}

interface SideBarProps {
    currentView?: string;
    onNavigate?: (view: string) => void;
}

export const SideBar: React.FC<SideBarProps> = ({
    currentView = 'dashboard',
    onNavigate,
}) => {
    const { resolvedTheme } = useTheme();
    const { user } = useAuth();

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

    // Preferência: recolher o segundo painel após escolher uma opção
    const [autoCollapseSubPanel, setAutoCollapseSubPanel] = useState<boolean>(() => {
        return localStorage.getItem(SUBPANEL_AUTO_COLLAPSE_KEY) === 'true';
    });

    const toggleAutoCollapseSubPanel = useCallback(() => {
        setAutoCollapseSubPanel((prev) => {
            const next = !prev;
            localStorage.setItem(SUBPANEL_AUTO_COLLAPSE_KEY, String(next));
            return next;
        });
    }, []);

    const activeGroup = getSubPanelGroup(currentView);
    const [subPanelOpen, setSubPanelOpen] = useState(true);

    // Ao entrar em outro grupo (ex.: Clientes → Serviços), o painel volta a abrir
    const [previousGroup, setPreviousGroup] = useState(activeGroup);
    if (activeGroup !== previousGroup) {
        setPreviousGroup(activeGroup);
        setSubPanelOpen(true);
    }

    const handleMainNavigate = (view: string) => {
        setSubPanelOpen(true);
        onNavigate?.(view);
    };

    const handleSubNavigate = (view: string) => {
        onNavigate?.(view);
        if (autoCollapseSubPanel) setSubPanelOpen(false);
    };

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
            id: 'contratos',
            label: 'Contratos',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="8" y1="13" x2="16" y2="13"></line>
                    <path d="M8 17c1.5-1.5 2.5 1.5 4 0s2.5 1.5 4 0"></path>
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
        {
            id: 'equipe',
            label: 'Equipe',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <polyline points="16 11 18 13 22 9"></polyline>
                </svg>
            ),
        },
    ].filter(item => {
        if (item.id === 'clientes') return pode(user, 'CLIENTE', 'ver') || pode(user, 'CLIENTE', 'criar') || pode(user, 'LEAD', 'ver');
        if (item.id === 'equipe') return pode(user, 'USUARIO', 'ver');
        if (item.id === 'contratos') return pode(user, 'CONTRATO', 'ver') || pode(user, 'MODELO_CONTRATO', 'criar');
        return true;
    });

    return (
        <div className="sidebar-wrapper" style={{ display: 'flex', height: '100%' }}>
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
                            const isActive = currentView === item.id || activeGroup === item.id;
                            return (
                                <li key={item.id} className="sidebar-menu-item">
                                    <button
                                        type="button"
                                        className={`sidebar-nav-link ${isActive ? 'active' : ''}`}
                                        onClick={() => handleMainNavigate(item.id)}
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
                <SideBarFooter collapsed={collapsed} />
            </aside>

            {/* Segunda Barra Lateral (abre quando uma rota do grupo está ativa;
                pode recolher sozinha após escolher uma opção, se o usuário preferir) */}
            {subPanelOpen && activeGroup === 'clientes' && (
                <SideBarCliente
                    onNavigate={handleSubNavigate}
                    autoCollapse={autoCollapseSubPanel}
                    onToggleAutoCollapse={toggleAutoCollapseSubPanel}
                />
            )}
            {subPanelOpen && activeGroup === 'servicos' && (
                <SideBarServico
                    onNavigate={handleSubNavigate}
                    autoCollapse={autoCollapseSubPanel}
                    onToggleAutoCollapse={toggleAutoCollapseSubPanel}
                />
            )}
            {subPanelOpen && activeGroup === 'contratos' && (
                <SideBarContrato
                    onNavigate={handleSubNavigate}
                    autoCollapse={autoCollapseSubPanel}
                    onToggleAutoCollapse={toggleAutoCollapseSubPanel}
                />
            )}
        </div>
    );
};

export default SideBar;
