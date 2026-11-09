// Caminhos das rotas, sem dependência dos componentes de página
// (pode ser importado por layouts e componentes sem gerar import circular)

export const ROUTE_PATHS = {
    login: '/login',
    dashboard: '/',
    clientes: '/clientes',
    'listar-cliente': '/clientes/lista',
    'cadastrar-cliente': '/clientes/cadastrar',
    'editar-cliente': '/clientes/editar',
    servicos: '/servicos',
    'cadastrar-tipo-servico': '/servicos/tipos/cadastrar',
    'listar-os': '/os',
    'cadastrar-os': '/os/cadastrar',
    'editar-os': '/os/:id/editar',
    sincronizacao: '/sincronizacao',
    equipe: '/equipe',
    'cadastrar-usuario': '/equipe/cadastrar',
    'editar-usuario': '/equipe/:id/editar',
    cargos: '/cargos',
    'cadastrar-cargo': '/cargos/cadastrar',
    'editar-cargo': '/cargos/:id/editar',
    contratos: '/contratos',
    'cadastrar-contrato': '/contratos/cadastrar',
    'detalhe-contrato': '/contratos/:id',
    'editar-contrato': '/contratos/:id/editar',
    'modelos-contrato': '/contratos/modelos',
    'cadastrar-modelo-contrato': '/contratos/modelos/cadastrar',
    'editar-modelo-contrato': '/contratos/modelos/:id/editar',
} as const;

export type AppRouteKey = keyof typeof ROUTE_PATHS;

/** Preenche os parâmetros de um caminho (ex.: `montarCaminho('editar-os', { id: 5 })` → `/os/5/editar`) */
export const montarCaminho = (chave: AppRouteKey, params: Record<string, string | number>): string =>
    ROUTE_PATHS[chave].replace(/:(\w+)/g, (_, nome: string) => encodeURIComponent(String(params[nome] ?? '')));

export const isAppRouteKey = (valor: string): valor is AppRouteKey => valor in ROUTE_PATHS;

/**
 * Converte uma chave de rota (ex.: 'listar-cliente') ou um caminho (ex.: '/clientes')
 * no caminho do React Router. Chaves desconhecidas viram caminhos e caem no 404.
 */
export const caminhoDaRota = (destino: string): string => {
    if (isAppRouteKey(destino)) return ROUTE_PATHS[destino];
    return destino.startsWith('/') ? destino : `/${destino}`;
};
