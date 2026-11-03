import { request, ApiError } from './api';
import type { DocumentoRegistrado, TipoDocumento } from './documentos.service';
import { criarSessaoEdicao } from './sessaoEdicao';

// =========================================================================
// Interfaces fiéis aos modelos do Prisma & DTOs do Backend
// =========================================================================

export interface IRg {
    rg: string;
    copiaRg?: boolean;
    uf: string;
    orgao: string;
    dataEmissao: string | Date;
}

export interface IEstadoCivil {
    id?: number;
    desc: string;
}

export interface IPessoaFisica {
    id?: number;
    cpf: string;
    copiaCpf?: boolean;
    nome: string;
    dataNascimento?: string | Date | null;
    estadoCivilId?: number | null;
    rg?: IRg | null;
    estadocivil?: IEstadoCivil | null;
    criadoEm?: string | Date;
    atualizadoEm?: string | Date | null;
}

export interface IPessoaJuridica {
    id?: number;
    representanteId?: number;
    cnpj: string;
    copiaCnpj?: boolean;
    inscricaoMunicipal?: string | null;
    copiaInscricao?: boolean;
    razaoSocial: string;
    nomeFantasia?: string | null;
    ramoAtividade?: string | null;
    representanteCargo?: string | null;
    criadoEm?: string | Date;
    atualizadoEm?: string | Date | null;
}

export interface IEndereco {
    id?: number;
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento?: string | null;
    ativo?: boolean;
    criadoEm?: string | Date;
    atualizadoEm?: string | Date | null;
}

export interface IImovelCliente {
    id: number;
    clienteId?: number;
    enderecoId?: number;
    ativo?: boolean;
    endereco: IEndereco;
}

export interface ClienteResponse {
    id: number;
    pfId: number;
    pjId?: number | null;
    email: string;
    celular?: string | null;
    telefone?: string | null;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm?: string | null;
    pf: IPessoaFisica;
    pj?: IPessoaJuridica | null;
    imoveis?: IImovelCliente[];
    /** Presente apenas em GET /cliente/:id e GET /cliente/cpf/:cpf */
    documentos?: DocumentoRegistrado[];
}

export interface ClientesListResponse {
    total: number;
    pagina: number;
    tamanho: number;
    clientes: ClienteResponse[];
}

export interface ClientePayload {
    email: string;
    celular?: string | null;
    telefone?: string | null;
    ativo?: boolean;
    pf: IPessoaFisica;
    /** `null` em edição = desvincular a Pessoa Jurídica do cliente */
    pj?: IPessoaJuridica | null;
    endereco?: IEndereco;
}

export interface ClienteSalvoResultado {
    cliente: ClienteResponse;
    /** Etapas secundárias que falharam sem impedir o salvamento do cliente */
    avisos: string[];
}

// =========================================================================
// Métodos de Integração com o Backend NestJS
// =========================================================================

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Executa uma etapa da orquestração; em caso de falha relança o erro
 * prefixado com a descrição da etapa, preservando o status HTTP.
 */
async function etapa<T>(descricao: string, fn: () => Promise<T>): Promise<T> {
    try {
        return await fn();
    } catch (err) {
        const status = err instanceof ApiError ? err.statusCode : 0;
        const details = err instanceof ApiError ? err.details : undefined;
        throw new ApiError(status, `${descricao}: ${mensagemDe(err)}`, details);
    }
}

/**
 * Busca todos os clientes ativos com paginação
 */
export async function clienteBuscarTodos(
    pagina: number = 1,
    tamanho: number = 20
): Promise<ClientesListResponse> {
    return request<ClientesListResponse>(`/cliente?pagina=${pagina}&tamanho=${tamanho}`);
}

/**
 * Busca um cliente pelo ID com suas relações (PF, RG, PJ, Imóveis, Documentos)
 */
export async function clienteBuscarPorId(id: number): Promise<ClienteResponse> {
    return request<ClienteResponse>(`/cliente/${id}`);
}

/**
 * Busca um cliente pelo CPF da Pessoa Física
 */
export async function clienteBuscarPorCPF(cpf: string): Promise<ClienteResponse> {
    const cpfFormatado = cpf.replace(/\D/g, '');
    return request<ClienteResponse>(`/cliente/cpf/${cpfFormatado}`);
}

/**
 * Cadastra um novo cliente com sua Pessoa Física, Pessoa Jurídica (se houver) e Endereço.
 * Falha no vínculo do endereço não desfaz o cliente: é devolvida em `avisos`.
 */
export async function clienteCadastrar(data: ClientePayload): Promise<ClienteSalvoResultado> {
    const cliente = await request<ClienteResponse>('/cliente', {
        method: 'POST',
        body: JSON.stringify({
            email: data.email,
            celular: data.celular || null,
            telefone: data.telefone || null,
            pf: data.pf,
            pj: data.pj ?? undefined,
        }),
    });

    const avisos: string[] = [];
    if (data.endereco) {
        try {
            await request('/endereco', {
                method: 'POST',
                body: JSON.stringify({ ...data.endereco, clienteId: cliente.id }),
            });
        } catch (err) {
            avisos.push(`Endereço não pôde ser vinculado: ${mensagemDe(err)}`);
        }
    }

    return { cliente, avisos };
}

/**
 * Atualiza um cliente e orquestra a atualização da PF, PJ e Endereço correspondentes.
 * A primeira etapa que falhar interrompe o fluxo e é propagada como ApiError.
 */
export async function clienteAtualiza(
    atual: ClienteResponse,
    data: ClientePayload
): Promise<ClienteResponse> {
    const id = atual.id;

    // 1. Dados de contato do cliente
    await request(`/cliente/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
            email: data.email,
            celular: data.celular || null,
            telefone: data.telefone || null,
            ativo: data.ativo,
        }),
    });

    // 2. Pessoa Física
    await etapa('Contato salvo, mas falha ao atualizar Pessoa Física', () =>
        request(`/pf/${atual.pfId}`, { method: 'PUT', body: JSON.stringify(data.pf) })
    );

    // 3. Pessoa Jurídica: atualiza, cria + vincula, ou desvincula
    if (data.pj === null && atual.pjId) {
        await etapa('Falha ao desvincular Pessoa Jurídica', () =>
            request(`/cliente/${id}`, { method: 'PUT', body: JSON.stringify({ pjId: null }) })
        );
    } else if (data.pj && atual.pjId) {
        await etapa('Falha ao atualizar Pessoa Jurídica', () =>
            request(`/pj/${atual.pjId}`, { method: 'PUT', body: JSON.stringify(data.pj) })
        );
    } else if (data.pj) {
        const pj = data.pj;
        await etapa('Falha ao vincular nova Pessoa Jurídica', async () => {
            const novaPJ = await request<IPessoaJuridica>('/pj', {
                method: 'POST',
                body: JSON.stringify({ ...pj, representanteId: atual.pfId }),
            });
            await request(`/cliente/${id}`, { method: 'PUT', body: JSON.stringify({ pjId: novaPJ.id }) });
        });
    }

    // 4. Endereço / Imóvel
    if (data.endereco) {
        const endereco = data.endereco;
        await etapa('Falha ao salvar endereço', () =>
            endereco.id
                ? request(`/endereco/${endereco.id}`, { method: 'PUT', body: JSON.stringify(endereco) })
                : request('/endereco', { method: 'POST', body: JSON.stringify({ ...endereco, clienteId: id }) })
        );
    }

    // Retorna o cliente atualizado com todas as relações
    return clienteBuscarPorId(id);
}

/**
 * Marca as flags de cópia arquivada (copiaCpf, copiaRg, copiaCnpj, copiaInscricao)
 * após os documentos terem sido salvos com sucesso na rede.
 */
export async function clienteMarcarCopias(cliente: ClienteResponse, tipos: TipoDocumento[]): Promise<void> {
    const pfData: Partial<IPessoaFisica> = {};
    if (tipos.includes('CPF')) pfData.copiaCpf = true;
    const rg = cliente.pf?.rg;
    if (tipos.includes('RG') && rg) {
        // O backend faz upsert do RG inteiro, então todos os campos precisam ir juntos
        pfData.rg = { rg: rg.rg, uf: rg.uf, orgao: rg.orgao, dataEmissao: rg.dataEmissao, copiaRg: true };
    }
    if (Object.keys(pfData).length) {
        await request(`/pf/${cliente.pfId}`, { method: 'PUT', body: JSON.stringify(pfData) });
    }

    const pjData: Partial<IPessoaJuridica> = {};
    if (tipos.includes('CNPJ')) pjData.copiaCnpj = true;
    if (tipos.includes('INSCRICAO')) pjData.copiaInscricao = true;
    if (cliente.pjId && Object.keys(pjData).length) {
        await request(`/pj/${cliente.pjId}`, { method: 'PUT', body: JSON.stringify(pjData) });
    }
}

/**
 * Desativa/Deleta um cliente pelo ID
 */
export async function clienteDeletar(id: number): Promise<{ message: string }> {
    return request<{ message: string }>(`/cliente/${id}`, {
        method: 'DELETE',
    });
}

// =========================================================================
// Cliente em Edição (Sessão) — guarda apenas o ID; os dados são sempre
// recarregados do backend ao abrir o formulário.
// =========================================================================
const sessaoCliente = criarSessaoEdicao('arch_cliente_edicao_id');

export const setClienteEmEdicaoId = sessaoCliente.definir;
export const getClienteEmEdicaoId = sessaoCliente.obter;
export const limparClienteEmEdicao = sessaoCliente.limpar;
