import { useAuth } from '../../../services/auth.context';
import { pode } from '../../../services/permissoes.service';
import { useTheme } from '../../../services/theme.context';
import SubSideBarHeader from './SubSideBarHeader';

interface SideBarContratoProps {
    onNavigate?: (view: string) => void;
    autoCollapse: boolean;
    onToggleAutoCollapse: () => void;
}

export default function SideBarContrato({ onNavigate, autoCollapse, onToggleAutoCollapse }: SideBarContratoProps) {
    const { resolvedTheme } = useTheme();
    const { user } = useAuth();

    // A consulta de modelos é aberta a quem está logado. O briefing vem antes do contrato (ADR 016)
    const itens = [
        { rota: 'briefings', rotulo: 'Briefings', visivel: pode(user, 'BRIEFING', 'ver') },
        { rota: 'modelos-briefing', rotulo: 'Modelos de Briefing', visivel: pode(user, 'BRIEFING', 'ver') || pode(user, 'MODELO_BRIEFING', 'criar') },
        { rota: 'contratos', rotulo: 'Contratos', visivel: pode(user, 'CONTRATO', 'ver') },
        { rota: 'modelos-contrato', rotulo: 'Modelos de Contrato', visivel: true },
    ].filter(item => item.visivel);

    return (
        <aside className={`vital-sub-sidebar vital-sub-sidebar--${resolvedTheme} sub-sidebar-painel`}>
            <SubSideBarHeader
                title="Contratos"
                autoCollapse={autoCollapse}
                onToggleAutoCollapse={onToggleAutoCollapse}
            />

            <ul className="sub-sidebar-menu-list sub-sidebar-lista">
                {itens.map(item => (
                    <li key={item.rota} className="sub-sidebar-menu-item">
                        <button type="button" className="sidebar-nav-link sub-sidebar-link" onClick={() => onNavigate?.(item.rota)}>
                            {item.rotulo}
                        </button>
                    </li>
                ))}
            </ul>
        </aside>
    );
}
