import { ApiError, request, RespostaDTO } from './api';
import type { DocumentoRegistrado, TipoDocumento } from './documentos.service';
import { criarSessaoEdicao } from './sessaoEdicao';

// =========================================================================
// Tipos fiéis ao INCLUDE_CLIENTE e aos DTOs de backend/src/pessoas (ADR 010)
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
    id: number;
    representanteId: number | null;
    /** Pessoa física que assina pela empresa: o cliente ou um terceiro */
    representante: IPessoaFisica | null;
    cnpj: string;
    copiaCnpj: boolean;
    /** Número de registro do contrato social na Junta Comercial (NIRE) */
    contratoSocial: string | null;
    copiaContratoSocial: boolean;
    razaoSocial: string;
    nomeFantasia: string | null;
    ramoAtividade: string | null;
    representanteCargo: string | null;
    contatoNome: string | null;
    /** E-mail ou telefone da pessoa de contato */
    contato: string | null;
    criadoEm?: string;
    atualizadoEm?: string | null;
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

/** Cliente pessoa física (`pf` preenchida) ou só pessoa jurídica (`pf` nula, com ao menos uma empresa) */
export interface ClienteResponse {
    id: number;
    pfId: number | null;
    email: string | null;
    celular?: string | null;
    telefone?: string | null;
    ativo: boolean;
    criadoEm: string;
    atualizadoEm?: string | null;
    pf: IPessoaFisica | null;
    pessoasJuridicas: { pjId: number; pj: IPessoaJuridica }[];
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

/** Empresa enviada no cadastro do cliente: sem `id` cria; com `id` atualiza e vincula */
export interface EmpresaPayload {
    id?: number;
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string | null;
    ramoAtividade: string | null;
    contratoSocial: string | null;
    representanteCargo: string | null;
    contatoNome: string | null;
    contato: string | null;
    /** A pessoa física do cliente é o representante legal */
    representanteEhCliente?: boolean;
    /** Representante que não é o cliente */
    representante?: IPessoaFisica;
    /** `null` remove o representante */
    representanteId?: number | null;
}

export interface ClientePayload {
    email: string | null;
    celular: string | null;
    telefone: string | null;
    ativo?: boolean;
    /** Ausente: cliente só pessoa jurídica */
    pf?: IPessoaFisica;
    /** A lista substitui as empresas vinculadas */
    pessoasJuridicas: EmpresaPayload[];
    endereco?: IEndereco;
    /** Lead que vira este cliente (só no cadastro) */
    leadId?: number;
}

export interface ClienteSalvoResultado {
    cliente: ClienteResponse;
    /** Etapas secundárias que falharam sem impedir o salvamento do cliente */
    avisos: string[];
}

// =========================================================================
// Nome do cliente
// =========================================================================

type ClienteNomeavel = {
    id: number;
    email?: string | null;
    pf?: { nome: string } | null;
    pessoasJuridicas?: { pj: { razaoSocial: string } }[];
};

/** Nome da pessoa física ou, no cliente só PJ, a razão social da primeira empresa. Também nomeia a pasta do cliente. */
export const nomeDoCliente = (c: ClienteNomeavel) =>
    c.pf?.nome || c.pessoasJuridicas?.[0]?.pj.razaoSocial || c.email || `Cliente #${c.id}`;

/** Cliente sem pessoa física */
export const ehClienteSoPJ = (c: Pick<ClienteResponse, 'pf'>) => !c.pf;

export const empresasDoCliente = (c: Pick<ClienteResponse, 'pessoasJuridicas'>) => c.pessoasJuridicas?.map(v => v.pj) ?? [];

// =========================================================================
// Métodos de Integração com o Backend NestJS
// =========================================================================

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Clientes ativos com paginação */
export async function clienteBuscarTodos(pagina: number = 1, tamanho: number = 20): Promise<ClientesListResponse> {
    const resposta = await request<RespostaDTO<ClienteResponse[]>>(`/cliente?pagina=${pagina}&tamanho=${tamanho}`);
    return { clientes: resposta.data ?? [], total: resposta.total ?? 0, pagina, tamanho };
}

/** Cliente com pessoa física, empresas, imóveis e documentos */
export async function clienteBuscarPorId(id: number): Promise<ClienteResponse> {
    const resposta = await request<RespostaDTO<ClienteResponse>>(`/cliente/${id}`);
    return resposta.data;
}

/** Cliente pelo CPF da pessoa física */
export async function clienteBuscarPorCPF(cpf: string): Promise<ClienteResponse> {
    const resposta = await request<RespostaDTO<ClienteResponse>>(`/cliente/cpf/${cpf.replace(/\D/g, '')}`);
    return resposta.data;
}

/** Empresa já cadastrada, para vincular ao cliente. `null` se o CNPJ não existe. */
export async function pessoaJuridicaBuscarPorCNPJ(cnpj: string): Promise<IPessoaJuridica | null> {
    try {
        const resposta = await request<RespostaDTO<IPessoaJuridica>>(`/pj/cnpj/${cnpj.replace(/\D/g, '')}`);
        return resposta.data;
    } catch (err) {
        if (err instanceof ApiError && err.statusCode === 404) return null;
        throw err;
    }
}

/** Corpo comum de POST e PUT /cliente: cliente, pessoa física e empresas numa transação */
const corpoCliente = (data: ClientePayload) => ({
    email: data.email,
    celular: data.celular,
    telefone: data.telefone,
    ...(data.ativo !== undefined && { ativo: data.ativo }),
    ...(data.pf && { pf: data.pf }),
    pessoasJuridicas: data.pessoasJuridicas,
});

/**
 * Cadastra o cliente com a pessoa física e as empresas, e depois o endereço.
 * Falha no vínculo do endereço não desfaz o cliente: é devolvida em `avisos`.
 */
export async function clienteCadastrar(data: ClientePayload): Promise<ClienteSalvoResultado> {
    const resposta = await request<RespostaDTO<ClienteResponse>>('/cliente', {
        method: 'POST',
        body: JSON.stringify({ ...corpoCliente(data), ...(data.leadId && { leadId: data.leadId }) }),
    });
    const cliente = resposta.data;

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

/** Atualiza o cliente, a pessoa física e as empresas; depois, o endereço. Devolve a ficha recarregada. */
export async function clienteAtualizar(atual: ClienteResponse, data: ClientePayload): Promise<ClienteResponse> {
    await request(`/cliente/${atual.id}`, { method: 'PUT', body: JSON.stringify(corpoCliente(data)) });

    if (data.endereco) {
        const endereco = data.endereco;
        try {
            await (endereco.id
                ? request(`/endereco/${endereco.id}`, { method: 'PUT', body: JSON.stringify(endereco) })
                : request('/endereco', { method: 'POST', body: JSON.stringify({ ...endereco, clienteId: atual.id }) }));
        } catch (err) {
            throw new Error(`Cliente salvo, mas falha ao salvar o endereço: ${mensagemDe(err)}`);
        }
    }

    return clienteBuscarPorId(atual.id);
}

/**
 * Marca as flags de cópia arquivada (copiaCpf, copiaRg, copiaCnpj, copiaContratoSocial)
 * depois que os documentos foram salvos na rede.
 */
export async function clienteMarcarCopias(
    cliente: ClienteResponse,
    tiposPF: TipoDocumento[],
    tiposPorEmpresa: Map<number, TipoDocumento[]>,
): Promise<void> {
    const pfData: Partial<IPessoaFisica> = {};
    if (tiposPF.includes('CPF')) pfData.copiaCpf = true;
    const rg = cliente.pf?.rg;
    if (tiposPF.includes('RG') && rg) {
        // O backend faz upsert do RG inteiro, então todos os campos precisam ir juntos
        pfData.rg = { rg: rg.rg, uf: rg.uf, orgao: rg.orgao, dataEmissao: rg.dataEmissao, copiaRg: true };
    }
    if (cliente.pfId && Object.keys(pfData).length) {
        await request(`/pf/${cliente.pfId}`, { method: 'PUT', body: JSON.stringify(pfData) });
    }

    for (const [pjId, tipos] of tiposPorEmpresa) {
        const pjData = {
            ...(tipos.includes('CNPJ') && { copiaCnpj: true }),
            ...(tipos.includes('CONTRATO_SOCIAL') && { copiaContratoSocial: true }),
        };
        if (Object.keys(pjData).length) {
            await request(`/pj/${pjId}`, { method: 'PUT', body: JSON.stringify(pjData) });
        }
    }
}

/** Desativa o cliente */
export async function clienteDeletar(id: number): Promise<void> {
    await request(`/cliente/${id}`, { method: 'DELETE' });
}

// =========================================================================
// Cliente em Edição (Sessão) — guarda apenas o ID; os dados são sempre
// recarregados do backend ao abrir o formulário.
// =========================================================================
const sessaoCliente = criarSessaoEdicao('arch_cliente_edicao_id');

export const setClienteEmEdicaoId = sessaoCliente.definir;
export const getClienteEmEdicaoId = sessaoCliente.obter;
export const limparClienteEmEdicao = sessaoCliente.limpar;
