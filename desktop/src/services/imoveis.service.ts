import { request, RespostaDTO } from './api';
import type { IPessoaFisica } from './clientes.service';
import type { DocumentoRegistrado } from './documentos.service';
import type { IMeioContato } from './leads.service';

// =========================================================================
// Tipos fiéis ao IMOVEL_RESUMO e ao INCLUDE_IMOVEL de backend/src/projeto/imovel (ADR 011)
// =========================================================================

export interface ITipoImovel {
    id: number;
    nome: string;
}

/** Imóvel como vem no cliente, no contrato, no projeto e na OS */
export interface IImovel {
    id: number;
    /** Vazio só nos imóveis cadastrados antes do ADR 011 */
    tipoImovelId: number | null;
    tipo: ITipoImovel | null;
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento: string | null;
    /** Decimal do banco, em texto (m²) */
    areaTotal: string | null;
    areaUtil: string | null;
    proprietarioPfId: number | null;
    proprietarioPjId: number | null;
    proprietarioMeioContatoId: number | null;
    proprietarioContato: string | null;
    ativo: boolean;
}

/** Cliente do imóvel, com o nome da PF ou da primeira empresa */
export interface ClienteDoImovel {
    id: number;
    email: string | null;
    pf: { id: number; nome: string } | null;
    pessoasJuridicas: { pj: { id: number; razaoSocial: string } }[];
}

/** Item de GET /imovel */
export interface ImovelListado extends IImovel {
    proprietarioPf: { id: number; nome: string; cpf: string } | null;
    proprietarioPj: { id: number; razaoSocial: string; cnpj: string } | null;
    proprietarioMeioContato: IMeioContato | null;
    clientes: { clienteId: number; cliente: ClienteDoImovel }[];
}

/** GET /imovel/:id: proprietário completo e documentos */
export interface ImovelCompleto extends Omit<ImovelListado, 'proprietarioPf' | 'proprietarioPj'> {
    proprietarioPf: (IPessoaFisica & { id: number }) | null;
    proprietarioPj: {
        id: number;
        razaoSocial: string;
        cnpj: string;
        nomeFantasia: string | null;
        copiaCnpj: boolean;
        copiaContratoSocial: boolean;
    } | null;
    documentos: { documentoId: number; documento: DocumentoRegistrado }[];
}

/** Empresa proprietária que não é do cliente: procurada pelo CNPJ no backend */
export interface EmpresaProprietariaPayload {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string | null;
}

/** Corpo de POST e PUT /imovel. Os campos de proprietário, quando presentes, substituem o atual. */
export interface ImovelPayload {
    tipoImovelId: number;
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento: string | null;
    areaTotal: number | null;
    areaUtil: number | null;
    proprietarioPfId: number | null;
    proprietarioPjId: number | null;
    proprietarioPf?: IPessoaFisica;
    proprietarioPj?: EmpresaProprietariaPayload;
    proprietarioMeioContatoId: number | null;
    proprietarioContato: string | null;
}

export interface ImoveisListResponse {
    total: number;
    imoveis: ImovelListado[];
}

// =========================================================================
// Descrição
// =========================================================================

/** "Rua A, 10 (apto 2) - Centro, Palmas/TO" */
export const descreverImovel = (i: Pick<IImovel, 'logradouro' | 'numero' | 'complemento' | 'bairro' | 'cidade' | 'estado'>) =>
    `${i.logradouro}, ${i.numero}${i.complemento ? ` (${i.complemento})` : ''} - ${i.bairro}, ${i.cidade}/${i.estado}`;

/** Imóveis ativos do cliente, a partir do vínculo N:N */
export const imoveisDoCliente = (c: { imoveis?: { imovel: IImovel }[] }) => c.imoveis?.map(v => v.imovel) ?? [];

/** "120,5 m²" */
export const formatarArea = (area: string | number | null | undefined) =>
    area === null || area === undefined || area === '' ? '' : `${Number(area).toLocaleString('pt-BR')} m²`;

// =========================================================================
// Métodos de integração com o backend NestJS
// =========================================================================

let tiposEmCache: Promise<ITipoImovel[]> | null = null;

/** Tipos de imóvel da tabela de apoio. Mudam só no seed, então ficam em cache. */
export function imovelBuscarTipos(): Promise<ITipoImovel[]> {
    tiposEmCache ??= request<RespostaDTO<ITipoImovel[]>>('/imovel/tipos')
        .then(r => r.data ?? [])
        .catch(err => {
            tiposEmCache = null;
            throw err;
        });
    return tiposEmCache;
}

/** Imóveis ativos. `busca` procura no endereço e no CEP. */
export async function imovelBuscarTodos(
    pagina = 1, tamanho = 10, filtros: { busca?: string; clienteId?: number } = {},
): Promise<ImoveisListResponse> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.busca?.trim()) params.set('busca', filtros.busca.trim());
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    const resposta = await request<RespostaDTO<ImovelListado[]>>(`/imovel?${params}`);
    return { imoveis: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function imovelBuscarPorId(id: number): Promise<ImovelCompleto> {
    const resposta = await request<RespostaDTO<ImovelCompleto>>(`/imovel/${id}`);
    return resposta.data;
}

export async function imovelCadastrar(payload: ImovelPayload, clienteIds: number[]): Promise<ImovelCompleto> {
    const resposta = await request<RespostaDTO<ImovelCompleto>>('/imovel', {
        method: 'POST',
        body: JSON.stringify({ ...payload, clienteIds }),
    });
    return resposta.data;
}

export async function imovelAtualizar(id: number, payload: ImovelPayload): Promise<ImovelCompleto> {
    const resposta = await request<RespostaDTO<ImovelCompleto>>(`/imovel/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    return resposta.data;
}

export async function imovelVincularCliente(id: number, clienteId: number): Promise<ImovelCompleto> {
    const resposta = await request<RespostaDTO<ImovelCompleto>>(`/imovel/${id}/clientes/${clienteId}`, { method: 'POST' });
    return resposta.data;
}

/** O imóvel continua cadastrado e ligado aos outros clientes */
export async function imovelDesvincularCliente(id: number, clienteId: number): Promise<void> {
    await request(`/imovel/${id}/clientes/${clienteId}`, { method: 'DELETE' });
}
