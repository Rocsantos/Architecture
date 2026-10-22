import React from 'react';
import LoginPage from '../pages/auth/login';
import Dashboard from '../pages/dashboard/Dashboard';
import AbaCliente from '../pages/cliente/AbaCliente';
import CadastrarCliente from '../pages/cliente/CadastrarCliente';
import AbaServico from '../pages/servico/AbaServico';
import CadastrarTipoServico from '../pages/servico/CadastrarTiposServico';
import SincronizacaoPage from '../pages/sincronizacao/SincronizacaoPage';

export type AppRouteKey =
    | 'login'
    | 'dashboard'
    | 'clientes'
    | 'cadastrar-cliente'
    | 'servicos'
    | 'cadastrar-tipo-servico'
    | 'sincronizacao';

export interface RouteDefinition {
    key: AppRouteKey;
    title: string;
    component: React.ComponentType<{ onNavigate?: (view: string) => void }>;
}

export const APP_ROUTES: Record<AppRouteKey, RouteDefinition> = {
    login: {
        key: 'login',
        title: 'Login',
        component: LoginPage,
    },
    dashboard: {
        key: 'dashboard',
        title: 'Painel Geral',
        component: Dashboard,
    },
    clientes: {
        key: 'clientes',
        title: 'Clientes',
        component: AbaCliente,
    },
    'cadastrar-cliente': {
        key: 'cadastrar-cliente',
        title: 'Cadastrar Cliente',
        component: CadastrarCliente,
    },
    servicos: {
        key: 'servicos',
        title: 'Serviços',
        component: AbaServico,
    },
    'cadastrar-tipo-servico': {
        key: 'cadastrar-tipo-servico',
        title: 'Cadastrar Tipo de Serviço',
        component: CadastrarTipoServico,
    },
    sincronizacao: {
        key: 'sincronizacao',
        title: 'Sincronização & Rede',
        component: SincronizacaoPage,
    },
};
