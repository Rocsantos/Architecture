import { useState } from 'react';
import { useAuth } from '../../../services/auth.context';
import { pode } from '../../../services/permissoes.service';
import { useTheme } from '../../../services/theme.context';
import SubSideBarHeader from './SubSideBarHeader';

interface SideBarClienteProps {
    onNavigate?: (view: string) => void;
    autoCollapse: boolean;
    onToggleAutoCollapse: () => void;
}

export default function SideBarCliente({ onNavigate, autoCollapse, onToggleAutoCollapse }: SideBarClienteProps) {

    const { resolvedTheme } = useTheme();
    const { user } = useAuth();
    // Estado para o campo de busca de clientes
    const [buscaCliente, setBuscaCliente] = useState('');

    return (
        <aside className={`vital-sub-sidebar vital-sub-sidebar--${resolvedTheme}`} style={{ width: '280px', borderLeft: '1px solid rgba(0,0,0,0.1)' }}>
            <SubSideBarHeader
                title="Gestão de Clientes"
                autoCollapse={autoCollapse}
                onToggleAutoCollapse={onToggleAutoCollapse}
            />

            <div className="sub-sidebar-search" style={{ padding: '0 20px 20px' }}>
                <input
                    type="text"
                    placeholder="Buscar nome, email ou CPF..."
                    value={buscaCliente}
                    onChange={(e) => setBuscaCliente(e.target.value)}
                    style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: '4px',
                        border: '1px solid #ccc'
                    }}
                />
            </div>

            <ul className="sub-sidebar-menu-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {pode(user, 'CLIENTE', 'criar') && (
                    <li className="sub-sidebar-menu-item">
                        <button
                            className="sidebar-nav-link"
                            onClick={() => onNavigate?.('cadastrar-cliente')}
                            style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                        >
                            Cadastrar Cliente
                        </button>
                    </li>
                )}
                {pode(user, 'CLIENTE', 'ver') && (
                    <li className="sub-sidebar-menu-item">
                        <button
                            className="sidebar-nav-link"
                            onClick={() => onNavigate?.('listar-cliente')}
                            style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                        >
                            Listar Cliente
                        </button>
                    </li>
                )}
                {pode(user, 'LEAD', 'ver') && (
                    <li className="sub-sidebar-menu-item">
                        <button
                            className="sidebar-nav-link"
                            onClick={() => onNavigate?.('leads')}
                            style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                        >
                            Leads
                        </button>
                    </li>
                )}
            </ul>
        </aside>
    )
}
