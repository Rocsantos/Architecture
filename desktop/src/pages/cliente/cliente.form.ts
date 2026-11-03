import type { ClientePayload, ClienteResponse, IEndereco, IPessoaJuridica, IRg } from '../../services/clientes.service';
import type { TipoDocumento } from '../../services/documentos.service';
import { inputDateParaIso, paraInputDate, somenteDigitos } from '../../utils/formatters';

export interface ClienteFormState {
    // Cliente
    email: string;
    celular: string;
    telefone: string;

    // Pessoa Física
    cpf: string;
    nome: string;
    dataNascimento: string;
    estadoCivilId: number;

    // RG
    rgNumero: string;
    rgUf: string;
    rgOrgao: string;
    rgDataEmissao: string;

    // Pessoa Jurídica
    ehEmpresa: boolean;
    cnpj: string;
    inscricaoMunicipal: string;
    razaoSocial: string;
    nomeFantasia: string;
    ramoAtividade: string;
    representanteCargo: string;

    // Endereço / Imóvel
    enderecoId?: number;
    cep: string;
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    estado: string;
}

/** Cópias já arquivadas no banco (flags copia*), por tipo de documento */
export type CopiasArquivadas = Record<TipoDocumento, boolean>;

export const ESTADOS_BRASILEIROS = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
    'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
];

// Não há endpoint de estado civil no backend; os IDs espelham o seed do banco
export const ESTADOS_CIVIS = [
    { id: 1, desc: 'Solteiro(a)' },
    { id: 2, desc: 'Casado(a)' },
    { id: 3, desc: 'União Estável' },
    { id: 4, desc: 'Divorciado(a)' },
    { id: 5, desc: 'Viúvo(a)' },
];

export const TIPOS_DOCUMENTO_PJ: TipoDocumento[] = ['CNPJ', 'INSCRICAO'];

export const formInicial: ClienteFormState = {
    email: '',
    celular: '',
    telefone: '',

    cpf: '',
    nome: '',
    dataNascimento: '',
    estadoCivilId: 1,

    rgNumero: '',
    rgUf: 'SP',
    rgOrgao: 'SSP',
    rgDataEmissao: '',

    ehEmpresa: false,
    cnpj: '',
    inscricaoMunicipal: '',
    razaoSocial: '',
    nomeFantasia: '',
    ramoAtividade: '',
    representanteCargo: 'Sócio-Administrador',

    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    estado: 'SP',
};

export const semCopias: CopiasArquivadas = { CPF: false, RG: false, CNPJ: false, INSCRICAO: false };

export function clienteParaForm(c: ClienteResponse): ClienteFormState {
    const pf = c.pf;
    const rg = pf?.rg;
    const pj = c.pj;
    const end = c.imoveis?.[0]?.endereco;

    return {
        email: c.email || '',
        celular: c.celular || '',
        telefone: c.telefone || '',

        cpf: pf?.cpf || '',
        nome: pf?.nome || '',
        dataNascimento: paraInputDate(pf?.dataNascimento),
        estadoCivilId: pf?.estadoCivilId || pf?.estadocivil?.id || 1,

        rgNumero: rg?.rg || '',
        rgUf: rg?.uf || 'SP',
        rgOrgao: rg?.orgao || 'SSP',
        rgDataEmissao: paraInputDate(rg?.dataEmissao),

        ehEmpresa: Boolean(c.pjId && pj),
        cnpj: pj?.cnpj || '',
        inscricaoMunicipal: pj?.inscricaoMunicipal || '',
        razaoSocial: pj?.razaoSocial || '',
        nomeFantasia: pj?.nomeFantasia || '',
        ramoAtividade: pj?.ramoAtividade || '',
        representanteCargo: pj?.representanteCargo || 'Sócio-Administrador',

        enderecoId: end?.id,
        cep: end?.cep || '',
        logradouro: end?.logradouro || '',
        numero: end?.numero || '',
        complemento: end?.complemento || '',
        bairro: end?.bairro || '',
        cidade: end?.cidade || '',
        estado: end?.estado || 'SP',
    };
}

export function copiasDoCliente(c: ClienteResponse | null): CopiasArquivadas {
    if (!c) return semCopias;
    return {
        CPF: Boolean(c.pf?.copiaCpf),
        RG: Boolean(c.pf?.rg?.copiaRg),
        CNPJ: Boolean(c.pj?.copiaCnpj),
        INSCRICAO: Boolean(c.pj?.copiaInscricao),
    };
}

/**
 * Validações espelhando os DTOs do backend (IPessoaFisica, IRg, IPessoaJuridica, IEndereco).
 * Retorna a primeira mensagem de erro, ou null se o formulário for válido.
 */
export function validarClienteForm(f: ClienteFormState, tiposPendentes: TipoDocumento[]): string | null {
    if (!f.nome.trim()) return 'Por favor, informe o nome completo da pessoa física.';
    if (somenteDigitos(f.cpf).length !== 11) return 'Informe um CPF válido com 11 dígitos.';
    if (!f.email.trim()) return 'O e-mail principal do cliente é obrigatório.';

    if (f.rgNumero.trim()) {
        if (!f.rgOrgao.trim() || !f.rgUf) return 'Informe o órgão emissor e a UF do RG.';
        if (!f.rgDataEmissao) return 'Informe a data de emissão do RG.';
    } else if (tiposPendentes.includes('RG')) {
        return 'Informe os dados do RG para anexar a cópia do documento.';
    }

    if (f.ehEmpresa) {
        if (somenteDigitos(f.cnpj).length !== 14) return 'Informe um CNPJ válido com 14 dígitos.';
        if (!f.razaoSocial.trim()) return 'A Razão Social da empresa é obrigatória.';
    }

    if (f.cep.trim()) {
        if (somenteDigitos(f.cep).length !== 8) return 'O CEP deve conter 8 dígitos.';
        if (!f.logradouro.trim() || !f.numero.trim() || !f.bairro.trim() || !f.cidade.trim()) {
            return 'Para vincular o endereço, preencha logradouro, número, bairro e cidade.';
        }
    }

    return null;
}

/**
 * Monta o payload enviado ao backend. As flags de cópia não são enviadas aqui
 * (exceto copiaRg, exigida pelo upsert do RG): elas só são marcadas após o upload.
 */
export function formParaPayload(
    f: ClienteFormState,
    copias: CopiasArquivadas,
    modoEdicao: boolean
): ClientePayload {
    const rg: IRg | null = f.rgNumero.trim()
        ? {
            rg: f.rgNumero.trim(),
            copiaRg: copias.RG,
            uf: f.rgUf,
            orgao: f.rgOrgao.trim(),
            dataEmissao: new Date(f.rgDataEmissao).toISOString(),
        }
        : null;

    const pj: IPessoaJuridica | null = f.ehEmpresa
        ? {
            cnpj: somenteDigitos(f.cnpj),
            razaoSocial: f.razaoSocial.trim(),
            nomeFantasia: f.nomeFantasia.trim() || null,
            ramoAtividade: f.ramoAtividade.trim() || null,
            inscricaoMunicipal: f.inscricaoMunicipal.trim() || null,
            representanteCargo: f.representanteCargo.trim() || 'Sócio-Administrador',
        }
        : null;

    const endereco: IEndereco | undefined = f.cep.trim()
        ? {
            id: f.enderecoId,
            cep: somenteDigitos(f.cep),
            estado: f.estado,
            cidade: f.cidade.trim(),
            bairro: f.bairro.trim(),
            logradouro: f.logradouro.trim(),
            numero: f.numero.trim(),
            complemento: f.complemento.trim() || null,
        }
        : undefined;

    return {
        email: f.email.trim(),
        celular: somenteDigitos(f.celular) || null,
        telefone: somenteDigitos(f.telefone) || null,
        pf: {
            cpf: somenteDigitos(f.cpf),
            nome: f.nome.trim(),
            dataNascimento: inputDateParaIso(f.dataNascimento),
            estadoCivilId: Number(f.estadoCivilId) || 1,
            ...(rg && { rg }),
        },
        // Em edição, `null` desvincula a PJ; no cadastro, apenas omite
        pj: pj ?? (modoEdicao ? null : undefined),
        endereco,
    };
}
