import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../../services/auth.context';
import { ThemeToggle } from "../ThemeToggle"
import { ConfiguracoesModal } from '../ConfiguracoesModal';

interface SideBarFooterProps {
    collapsed: boolean;
}

export default function SideBarFooter({ collapsed }: SideBarFooterProps) {
    const { user, logout } = useAuth();
    const [configAberta, setConfigAberta] = useState(false);

    return (
        <div className="sidebar-footer">
            {!collapsed && (
                <div className="sidebar-theme-container">
                    <span className="sidebar-section-subtitle">Aparência</span>
                    <ThemeToggle />
                </div>
            )}

            <div className="sidebar-user-card">
                <div className="user-avatar-small" title={collapsed ? (user?.username || 'Usuário') : undefined}>
                    {(user?.username?.[0] || 'U').toUpperCase()}
                </div>
                {!collapsed && (
                    <div className="user-details-mini">
                        <span className="user-name-mini">{user?.username || 'Usuário'}</span>
                        <span className="user-role-mini">{user?.email || 'vital@arch.com'}</span>
                    </div>
                )}
                <button
                    type="button"
                    className="sidebar-logout-btn sidebar-config-btn"
                    onClick={() => setConfigAberta(true)}
                    title="Configurações"
                    aria-label="Configurações"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3"></circle>
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                    </svg>
                </button>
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

            {/* Portal: evita que o modal herde o contexto de empilhamento/cores da sidebar */}
            {configAberta && createPortal(<ConfiguracoesModal onFechar={() => setConfigAberta(false)} />, document.body)}
        </div>
    )
}
