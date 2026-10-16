import { useAuth } from '../../../services/auth.context';
import { ThemeToggle } from "../ThemeToggle"

interface SideBarFooterProps {
    collapsed: boolean;
}

export default function SideBarFooter({ collapsed }: SideBarFooterProps) {
    const { user, logout } = useAuth();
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
    )
}
