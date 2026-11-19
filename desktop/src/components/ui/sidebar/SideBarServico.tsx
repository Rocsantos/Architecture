import { useAuth } from '../../../services/auth.context';
import { pode } from '../../../services/permissoes.service';
import { useTheme } from '../../../services/theme.context';
import SubSideBarHeader from './SubSideBarHeader';

interface SideBarServicoProps {
    onNavigate?: (view: string) => void;
    autoCollapse: boolean;
    onToggleAutoCollapse: () => void;
}

export default function SideBarServico({ onNavigate, autoCollapse, onToggleAutoCollapse }: SideBarServicoProps) {
    const { resolvedTheme } = useTheme();
    const { user } = useAuth();

    // A OS nasce no projeto: "Nova OS" fica na tela do projeto
    const itens = [
        { rota: 'projetos', rotulo: 'Projetos', visivel: pode(user, 'PROJETO', 'ver') },
        { rota: 'listar-os', rotulo: 'Ordens de Serviço', visivel: pode(user, 'OS', 'ver') },
        { rota: 'linha-do-tempo', rotulo: 'Linha do Tempo', visivel: pode(user, 'OS', 'ver') },
        { rota: 'kanban-os', rotulo: 'Kanban', visivel: pode(user, 'OS', 'ver') },
        { rota: 'cadastrar-tipo-servico', rotulo: 'Cadastrar Tipo de Serviço', visivel: pode(user, 'TIPO_SERVICO', 'criar') },
        {
            rota: 'etapas',
            rotulo: 'Fluxos dos Serviços',
            visivel: pode(user, 'TIPO_SERVICO', 'criar') || pode(user, 'TIPO_SERVICO', 'editar'),
        },
        {
            rota: 'fases',
            rotulo: 'Fases dos Serviços',
            visivel: pode(user, 'TIPO_SERVICO', 'criar') || pode(user, 'TIPO_SERVICO', 'editar'),
        },
        {
            rota: 'tags',
            rotulo: 'Tags das OS',
            visivel: pode(user, 'TAG', 'criar') || pode(user, 'TAG', 'editar') || pode(user, 'TAG', 'excluir'),
        },
    ].filter(item => item.visivel);

    return (
        <aside className={`vital-sub-sidebar vital-sub-sidebar--${resolvedTheme} sub-sidebar-painel`}>
            <SubSideBarHeader
                title="Gestão de Serviços"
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
