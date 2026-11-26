import { request, RespostaDTO } from './api';
import { salvarNaPastaDoCliente } from './arquivos.service';
import { nomeDoCliente } from './clientes.service';
import type { ICampoBriefing } from './modelosBriefing.service';
import type { IClienteResumoOS } from './ordensServico.service';
import { BlocoDeRelatorio, gerarPdfDeRelatorio } from './pdf.service';

// Briefing de cliente ou lead, preenchido pela equipe a partir de um modelo (ADR 016).
// Tipos fiéis aos includes de backend/src/briefing/briefing/briefing.service.ts

/** Valor do endereço do imóvel (ENDERECO_IMOVEL) */
export interface EnderecoBriefing {
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento: string | null;
}

/** Item marcado no checklist; a quantidade só existe no checklist com quantidade */
export interface ItemChecklist {
    opcao: string;
    quantidade?: number;
}

/**
 * Valor de uma resposta, conforme o tipo do campo: texto, número, data AAAA-MM-DD, sim/não, opção,
 * itens do checklist, endereço, ID do tipo de imóvel, IDs dos tipos de serviço ou, no grupo, a quantidade de repetições
 */
export type ValorResposta = string | number | boolean | ItemChecklist[] | EnderecoBriefing | number[] | null;

export interface RespostaBriefing {
    id: number;
    campoId: number;
    /** 0 fora de grupo; 1, 2... em cada repetição do grupo */
    instancia: number;
    valor: ValorResposta;
    /** Imóvel criado a partir deste endereço para o contrato */
    imovelId: number | null;
}

export interface LeadDoBriefing {
    id: number;
    nome: string;
    email: string | null;
    celular: string | null;
    clienteId: number | null;
}

export interface BriefingResumo {
    id: number;
    modeloBriefingId: number;
    clienteId: number | null;
    leadId: number | null;
    titulo: string;
    data: string;
    documentoId: number | null;
    criadoEm: string;
    atualizadoEm: string | null;
    modelo: { id: number; titulo: string };
    cliente: IClienteResumoOS | null;
    lead: LeadDoBriefing | null;
    criadoPor: { id: string; username: string };
    contratos: { id: number; titulo: string }[];
}

export interface BriefingResponse extends BriefingResumo {
    documento: { id: number; descricao: string; localizado: string } | null;
    /** Campos de primeiro nível, cada grupo com os campos de dentro */
    campos: (ICampoBriefing & { filhos: ICampoBriefing[] })[];
    respostas: RespostaBriefing[];
    /** Obrigatórios sem resposta: "Casa 2 › Endereço" */
    pendencias: string[];
}

export interface BriefingPayload {
    modeloBriefingId: number;
    clienteId: number | null;
    leadId: number | null;
    titulo: string;
    /** AAAA-MM-DD */
    data: string;
}

export interface RespostaPayload {
    campoId: number;
    instancia: number;
    valor: ValorResposta;
}

export interface BriefingFiltro {
    clienteId?: number;
    leadId?: number;
    busca?: string;
    dataInicio?: string;
    dataFim?: string;
}

/** GET /briefing/:id/relatorio: as respostas em texto, na ordem do formulário */
export interface RelatorioBriefing {
    id: number;
    titulo: string;
    data: string;
    modelo: string;
    clienteId: number | null;
    /** Cliente ou lead */
    nome: string;
    blocos: BlocoDeRelatorio[];
    pendencias: string[];
}

/** GET /briefing/:id/contrato: o contrato sugerido a partir do briefing */
export interface SugestaoContrato {
    briefingId: number;
    clienteId: number;
    titulo: string;
    imoveis: { imovelId: number; rotulo: string; tipoServicoIds: number[] }[];
    /** Imóveis do briefing ainda sem imóvel do cadastro */
    pendentes: string[];
}

/** Cliente do briefing ou, enquanto não houver, o lead */
export const nomeDoBriefing = (b: Pick<BriefingResumo, 'cliente' | 'lead'>) =>
    b.cliente ? nomeDoCliente(b.cliente) : b.lead ? `${b.lead.nome} (lead)` : '—';

export async function briefingBuscarTodos(
    pagina: number = 1, tamanho: number = 15, filtros: BriefingFiltro = {},
): Promise<{ briefings: BriefingResumo[]; total: number }> {
    const params = new URLSearchParams({ pagina: String(pagina), tamanho: String(tamanho) });
    if (filtros.clienteId) params.set('clienteId', String(filtros.clienteId));
    if (filtros.leadId) params.set('leadId', String(filtros.leadId));
    if (filtros.busca?.trim()) params.set('busca', filtros.busca.trim());
    if (filtros.dataInicio) params.set('dataInicio', filtros.dataInicio);
    if (filtros.dataFim) params.set('dataFim', filtros.dataFim);
    const resposta = await request<RespostaDTO<BriefingResumo[]>>(`/briefing?${params}`);
    return { briefings: resposta.data ?? [], total: resposta.total ?? 0 };
}

export async function briefingBuscarPorId(id: number): Promise<BriefingResponse> {
    const resposta = await request<RespostaDTO<BriefingResponse>>(`/briefing/${id}`);
    return resposta.data;
}

/** Cria o briefing com a cópia dos campos do modelo */
export async function briefingCadastrar(data: BriefingPayload): Promise<BriefingResponse> {
    const resposta = await request<RespostaDTO<BriefingResponse>>('/briefing', { method: 'POST', body: JSON.stringify(data) });
    return resposta.data;
}

export async function briefingAtualizar(id: number, data: Partial<Omit<BriefingPayload, 'modeloBriefingId'>>): Promise<BriefingResponse> {
    const resposta = await request<RespostaDTO<BriefingResponse>>(`/briefing/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    return resposta.data;
}

export async function briefingDeletar(id: number): Promise<void> {
    await request(`/briefing/${id}`, { method: 'DELETE' });
}

/** Grava todas as respostas do formulário: as que não forem enviadas são apagadas */
export async function briefingSalvarRespostas(id: number, respostas: RespostaPayload[]): Promise<BriefingResponse> {
    const resposta = await request<RespostaDTO<BriefingResponse>>(`/briefing/${id}/respostas`, {
        method: 'PUT',
        body: JSON.stringify({ respostas }),
    });
    return resposta.data;
}

export async function briefingBuscarRelatorio(id: number): Promise<RelatorioBriefing> {
    const resposta = await request<RespostaDTO<RelatorioBriefing>>(`/briefing/${id}/relatorio`);
    return resposta.data;
}

/** Cria ou vincula os imóveis do cliente a partir dos endereços do briefing */
export async function briefingCriarImoveis(id: number): Promise<{ imoveis: { rotulo: string; imovelId: number; criado: boolean }[] }> {
    const resposta = await request<RespostaDTO<{ imoveis: { rotulo: string; imovelId: number; criado: boolean }[] }>>(
        `/briefing/${id}/imoveis`, { method: 'POST' },
    );
    return resposta.data;
}

export async function briefingBuscarContrato(id: number): Promise<SugestaoContrato> {
    const resposta = await request<RespostaDTO<SugestaoContrato>>(`/briefing/${id}/contrato`);
    return resposta.data;
}

const dataBr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/**
 * Gera o PDF do relatório, grava em `<id> - <cliente>\Briefings\` pelo Rust e registra o caminho no backend.
 * Só com cliente: o lead ainda não tem pasta. Gerar de novo substitui o arquivo.
 */
export async function briefingGerarPdf(briefing: BriefingResumo, relatorio: RelatorioBriefing): Promise<string> {
    if (!briefing.cliente) {
        throw new Error('O briefing é de um lead: converta o lead em cliente para gravar o PDF na pasta dele.');
    }
    const conteudo = await gerarPdfDeRelatorio({
        titulo: `Briefing — ${relatorio.titulo}`,
        cabecalho: [`Cliente: ${relatorio.nome}`, `Data: ${dataBr(relatorio.data)}`, `Modelo: ${relatorio.modelo}`],
        blocos: relatorio.blocos,
        identificacao: `Briefing nº ${relatorio.id} · ${relatorio.titulo}`,
    });
    const caminho = await salvarNaPastaDoCliente(
        briefing.cliente.id, nomeDoCliente(briefing.cliente), `Briefing ${briefing.id}.pdf`, conteudo, ['Briefings'],
    );
    await request(`/briefing/${briefing.id}/pdf`, { method: 'PUT', body: JSON.stringify({ localizado: caminho }) });
    return caminho;
}
