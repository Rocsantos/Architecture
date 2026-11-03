import { useTheme } from '../../../services/theme.context';

interface SideBarServicoProps {
    onNavigate?: (view: string) => void;
}

export default function SideBarServico({ onNavigate }: SideBarServicoProps) {
    const { resolvedTheme } = useTheme();

    return (
        <aside className={`vital-sub-sidebar vital-sub-sidebar--${resolvedTheme}`} style={{ width: '280px', borderLeft: '1px solid rgba(0,0,0,0.1)' }}>
            <div className="sub-sidebar-header" style={{ padding: '20px' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Gestão de Serviços</h3>
            </div>

            <ul className="sub-sidebar-menu-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                <li className="sub-sidebar-menu-item">
                    <button
                        className="sidebar-nav-link"
                        onClick={() => onNavigate?.('cadastrar-tipo-servico')}
                        style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                    >
                        Cadastrar Tipo de Serviço
                    </button>
                </li>
                <li className="sub-sidebar-menu-item">
                    <button
                        className="sidebar-nav-link"
                        onClick={() => onNavigate?.('listar-os')}
                        style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                    >
                        Ordens de Serviço
                    </button>
                </li>
                <li className="sub-sidebar-menu-item">
                    <button
                        className="sidebar-nav-link"
                        onClick={() => onNavigate?.('cadastrar-os')}
                        style={{ width: '100%', padding: '12px 20px', textAlign: 'left', background: 'transparent', border: 'none', cursor: 'pointer' }}
                    >
                        Nova Ordem de Serviço
                    </button>
                </li>
            </ul>
        </aside>
    )
}
