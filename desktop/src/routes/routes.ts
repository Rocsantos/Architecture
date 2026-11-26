import React from 'react';
import LoginPage from '../pages/auth/login';
import Dashboard from '../pages/dashboard/Dashboard';
import AbaCliente from '../pages/cliente/AbaCliente';
import ListarCliente from '../pages/cliente/ListarCliente';
import CadastrarCliente from '../pages/cliente/CadastrarCliente';
import ListarLead from '../pages/lead/ListarLead';
import AbaServico from '../pages/servico/AbaServico';
import CadastrarTipoServico from '../pages/servico/CadastrarTiposServico';
import SincronizacaoPage from '../pages/sincronizacao/SincronizacaoPage';
import ListarOrdemServico from '../pages/ordemServico/ListarOrdemServico';
import ListarEquipe from '../pages/equipe/ListarEquipe';
import CadastrarUsuario from '../pages/equipe/CadastrarUsuario';
import ListarCargo from '../pages/cargo/ListarCargo';
import CadastrarCargo from '../pages/cargo/CadastrarCargo';
import ListarContrato from '../pages/contrato/ListarContrato';
import CadastrarContrato from '../pages/contrato/CadastrarContrato';
import DetalheContrato from '../pages/contrato/DetalheContrato';
import ListarModeloContrato from '../pages/modeloContrato/ListarModeloContrato';
import CadastrarModeloContrato from '../pages/modeloContrato/CadastrarModeloContrato';
import ListarBriefing from '../pages/briefing/ListarBriefing';
import DetalheBriefing from '../pages/briefing/DetalheBriefing';
import ListarModeloBriefing from '../pages/modeloBriefing/ListarModeloBriefing';
import CadastrarModeloBriefing from '../pages/modeloBriefing/CadastrarModeloBriefing';
import ListarProjeto from '../pages/projeto/ListarProjeto';
import CadastrarProjeto from '../pages/projeto/CadastrarProjeto';
import DetalheProjeto from '../pages/projeto/DetalheProjeto';
import ListarEtapa from '../pages/etapa/ListarEtapa';
import ListarFase from '../pages/fase/ListarFase';
import ListarTag from '../pages/tag/ListarTag';
import LinhaDoTempoOs from '../pages/ordemServico/LinhaDoTempoOs';
import KanbanOs from '../pages/ordemServico/KanbanOs';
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
    leads: { title: 'Leads', component: ListarLead },
    servicos: { title: 'Serviços', component: AbaServico },
    'cadastrar-tipo-servico': { title: 'Cadastrar Tipo de Serviço', component: CadastrarTipoServico },
    'listar-os': { title: 'Ordens de Serviço', component: ListarOrdemServico },
    sincronizacao: { title: 'Sincronização & Rede', component: SincronizacaoPage },
    equipe: { title: 'Equipe', component: ListarEquipe },
    'cadastrar-usuario': { title: 'Novo Usuário', component: CadastrarUsuario },
    'editar-usuario': { title: 'Editar Usuário', component: CadastrarUsuario },
    cargos: { title: 'Cargos', component: ListarCargo },
    'cadastrar-cargo': { title: 'Novo Cargo', component: CadastrarCargo },
    'editar-cargo': { title: 'Editar Cargo', component: CadastrarCargo },
    contratos: { title: 'Contratos', component: ListarContrato },
    'cadastrar-contrato': { title: 'Novo Contrato', component: CadastrarContrato },
    'detalhe-contrato': { title: 'Contrato', component: DetalheContrato },
    'editar-contrato': { title: 'Editar Contrato', component: CadastrarContrato },
    'modelos-contrato': { title: 'Modelos de Contrato', component: ListarModeloContrato },
    'cadastrar-modelo-contrato': { title: 'Novo Modelo de Contrato', component: CadastrarModeloContrato },
    'editar-modelo-contrato': { title: 'Editar Modelo de Contrato', component: CadastrarModeloContrato },
    briefings: { title: 'Briefings', component: ListarBriefing },
    'detalhe-briefing': { title: 'Briefing', component: DetalheBriefing },
    'modelos-briefing': { title: 'Modelos de Briefing', component: ListarModeloBriefing },
    'cadastrar-modelo-briefing': { title: 'Novo Modelo de Briefing', component: CadastrarModeloBriefing },
    'editar-modelo-briefing': { title: 'Editar Modelo de Briefing', component: CadastrarModeloBriefing },
    projetos: { title: 'Projetos', component: ListarProjeto },
    'detalhe-projeto': { title: 'Projeto', component: DetalheProjeto },
    'editar-projeto': { title: 'Editar Projeto', component: CadastrarProjeto },
    etapas: { title: 'Fluxos dos Serviços', component: ListarEtapa },
    fases: { title: 'Fases dos Serviços', component: ListarFase },
    tags: { title: 'Tags das OS', component: ListarTag },
    'linha-do-tempo': { title: 'Linha do Tempo', component: LinhaDoTempoOs },
    'kanban-os': { title: 'Kanban das OS', component: KanbanOs },
};

export const APP_ROUTES = Object.fromEntries(
    (Object.keys(ROUTE_CONFIG) as AppRouteKey[]).map(key => [
        key,
        { key, path: ROUTE_PATHS[key], ...ROUTE_CONFIG[key] },
    ])
) as Record<AppRouteKey, RouteDefinition>;
