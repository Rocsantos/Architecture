import React from 'react';
import LoginPage from '../pages/auth/login';
import Dashboard from '../pages/dashboard/Dashboard';
import AbaCliente from '../pages/cliente/AbaCliente';
import ListarCliente from '../pages/cliente/ListarCliente';
import CadastrarCliente from '../pages/cliente/CadastrarCliente';
import AbaServico from '../pages/servico/AbaServico';
import CadastrarTipoServico from '../pages/servico/CadastrarTiposServico';
import SincronizacaoPage from '../pages/sincronizacao/SincronizacaoPage';
import CadastrarOrdemServico from '../pages/ordemServico/CadastrarOrdemServico';
import ListarOrdemServico from '../pages/ordemServico/ListarOrdemServico';
import ListarEquipe from '../pages/equipe/ListarEquipe';
import CadastrarUsuario from '../pages/equipe/CadastrarUsuario';
import ListarCargo from '../pages/cargo/ListarCargo';
import CadastrarCargo from '../pages/cargo/CadastrarCargo';
import { AppRouteKey, ROUTE_PATHS } from './paths';

export { ROUTE_PATHS, isAppRouteKey, caminhoDaRota, montarCaminho } from './paths';
export type { AppRouteKey } from './paths';

export interface RouteDefinition {
    key: AppRouteKey;
    /** Caminho no React Router */
    path: string;
    title: string;
    component: React.ComponentType<{ onNavigate?: (view: string) => void }>;
    /** Acessível sem autenticação */
    publica?: boolean;
}

type RouteConfig = Omit<RouteDefinition, 'key' | 'path'>;

const ROUTE_CONFIG: Record<AppRouteKey, RouteConfig> = {
    login: { title: 'Login', component: LoginPage, publica: true },
    dashboard: { title: 'Painel Geral', component: Dashboard },
    clientes: { title: 'Clientes', component: AbaCliente },
    'listar-cliente': { title: 'Listar Clientes', component: ListarCliente },
    'cadastrar-cliente': { title: 'Cadastrar Cliente', component: CadastrarCliente },
    'editar-cliente': { title: 'Editar Cliente', component: CadastrarCliente },
    servicos: { title: 'Serviços', component: AbaServico },
    'cadastrar-tipo-servico': { title: 'Cadastrar Tipo de Serviço', component: CadastrarTipoServico },
    'listar-os': { title: 'Ordens de Serviço', component: ListarOrdemServico },
    'cadastrar-os': { title: 'Nova Ordem de Serviço', component: CadastrarOrdemServico },
    'editar-os': { title: 'Editar Ordem de Serviço', component: CadastrarOrdemServico },
    sincronizacao: { title: 'Sincronização & Rede', component: SincronizacaoPage },
    equipe: { title: 'Equipe', component: ListarEquipe },
    'cadastrar-usuario': { title: 'Novo Usuário', component: CadastrarUsuario },
    'editar-usuario': { title: 'Editar Usuário', component: CadastrarUsuario },
    cargos: { title: 'Cargos', component: ListarCargo },
    'cadastrar-cargo': { title: 'Novo Cargo', component: CadastrarCargo },
    'editar-cargo': { title: 'Editar Cargo', component: CadastrarCargo },
};

export const APP_ROUTES = Object.fromEntries(
    (Object.keys(ROUTE_CONFIG) as AppRouteKey[]).map(key => [
        key,
        { key, path: ROUTE_PATHS[key], ...ROUTE_CONFIG[key] },
    ])
) as Record<AppRouteKey, RouteDefinition>;
