import type { ClientePayload, ClienteResponse, EmpresaPayload, IPessoaFisica, IPessoaJuridica, IRg } from '../../services/clientes.service';
import { TIPOS_DOCUMENTO_PJ, type DocumentoPendente, type TipoDocumento } from '../../services/documentos.service';
import { inputDateParaIso, paraInputDate, somenteDigitos } from '../../utils/formatters';

/** Cliente pessoa física ou só pessoa jurídica (ADR 010) */
export type TipoCliente = 'PF' | 'PJ';

/** Quem representa a empresa: o próprio cliente, outra pessoa ou ninguém por enquanto */
export type OpcaoRepresentante = 'CLIENTE' | 'OUTRA' | 'NENHUM';

/** Campos de uma pessoa física: o titular do cliente, o representante de uma empresa ou o proprietário de um imóvel */
export interface PessoaForm {
    cpf: string;
    nome: string;
    dataNascimento: string;
    estadoCivilId: number;
    rgNumero: string;
    rgUf: string;
    rgOrgao: string;
    rgDataEmissao: string;
    /** Canal do contato da pessoa (MeioContato, ADR 011). Vazio: sem canal */
    meioContatoId: string;
    contato: string;
}

export interface EmpresaForm {
    /** Chave local do cartão, estável enquanto o formulário está aberto */
    chave: string;
    /** Empresa já cadastrada: atualiza e vincula */
    id?: number;
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string;
    ramoAtividade: string;
    contratoSocial: string;
    contatoNome: string;
    /** Canal do contato (MeioContato, ADR 011). Vazio: sem canal */
    meioContatoId: string;
    contato: string;
    representante: OpcaoRepresentante;
    representanteCargo: string;
    /** Representante que não é o cliente */
    outro: PessoaForm;
    /** Cópias já arquivadas no banco */
    copiaCnpj: boolean;
    copiaContratoSocial: boolean;
}

export interface ClienteFormState extends PessoaForm {
    tipo: TipoCliente;
    email: string;
    celular: string;
    telefone: string;

    empresas: EmpresaForm[];
}

/** Campos do topo do formulário, alterados pelo `handleChange` */
export type CampoCliente = Exclude<keyof ClienteFormState, 'empresas' | 'tipo'>;
export type CampoEmpresa = Exclude<keyof EmpresaForm, 'chave' | 'id' | 'outro' | 'copiaCnpj' | 'copiaContratoSocial'>;

/** Cópias da pessoa física já arquivadas no banco (flags copia*) */
export type CopiasPF = { CPF: boolean; RG: boolean };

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

export const pessoaInicial: PessoaForm = {
    cpf: '',
    nome: '',
    dataNascimento: '',
    estadoCivilId: 1,
    rgNumero: '',
    rgUf: 'SP',
    rgOrgao: 'SSP',
    rgDataEmissao: '',
    meioContatoId: '',
    contato: '',
};

let sequencia = 0;
const novaChave = () => `empresa-${Date.now()}-${sequencia++}`;

export const empresaInicial = (tipo: TipoCliente): EmpresaForm => ({
    chave: novaChave(),
    cnpj: '',
    razaoSocial: '',
    nomeFantasia: '',
    ramoAtividade: '',
    contratoSocial: '',
    contatoNome: '',
    meioContatoId: '',
    contato: '',
    // Cliente sem PF não pode ser o representante
    representante: tipo === 'PF' ? 'CLIENTE' : 'NENHUM',
    representanteCargo: 'Sócio-Administrador',
    outro: pessoaInicial,
    copiaCnpj: false,
    copiaContratoSocial: false,
});

export const formInicial: ClienteFormState = {
    ...pessoaInicial,
    tipo: 'PF',
    email: '',
    celular: '',
    telefone: '',
    empresas: [],
};

export const pessoaParaForm = (pf: IPessoaFisica | null | undefined): PessoaForm => ({
    cpf: pf?.cpf || '',
    nome: pf?.nome || '',
    dataNascimento: paraInputDate(pf?.dataNascimento),
    estadoCivilId: pf?.estadoCivilId || pf?.estadocivil?.id || 1,
    rgNumero: pf?.rg?.rg || '',
    rgUf: pf?.rg?.uf || 'SP',
    rgOrgao: pf?.rg?.orgao || 'SSP',
    rgDataEmissao: paraInputDate(pf?.rg?.dataEmissao),
    meioContatoId: pf?.meioContatoId ? String(pf.meioContatoId) : '',
    contato: pf?.contato || '',
});

/** Empresa do banco no formato do cartão. `pfIdCliente` diz se o representante é o próprio cliente. */
export function empresaParaForm(pj: IPessoaJuridica, pfIdCliente: number | null): EmpresaForm {
    const representante: OpcaoRepresentante = !pj.representanteId
        ? 'NENHUM'
        : pj.representanteId === pfIdCliente ? 'CLIENTE' : 'OUTRA';
    return {
        chave: novaChave(),
        id: pj.id,
        cnpj: pj.cnpj,
        razaoSocial: pj.razaoSocial,
        nomeFantasia: pj.nomeFantasia || '',
        ramoAtividade: pj.ramoAtividade || '',
        contratoSocial: pj.contratoSocial || '',
        contatoNome: pj.contatoNome || '',
        meioContatoId: pj.meioContatoId ? String(pj.meioContatoId) : '',
        contato: pj.contato || '',
        representante,
        representanteCargo: pj.representanteCargo || '',
        outro: representante === 'OUTRA' ? pessoaParaForm(pj.representante) : pessoaInicial,
        copiaCnpj: pj.copiaCnpj,
        copiaContratoSocial: pj.copiaContratoSocial,
    };
}

export function clienteParaForm(c: ClienteResponse): ClienteFormState {
    return {
        ...pessoaParaForm(c.pf),
        tipo: c.pf ? 'PF' : 'PJ',
        email: c.email || '',
        celular: c.celular || '',
        telefone: c.telefone || '',
        empresas: (c.pessoasJuridicas ?? []).map(v => empresaParaForm(v.pj, c.pfId)),
    };
}

export const copiasDoCliente = (c: ClienteResponse | null): CopiasPF => ({
    CPF: Boolean(c?.pf?.copiaCpf),
    RG: Boolean(c?.pf?.rg?.copiaRg),
});

const ehDocumentoPJ = (d: DocumentoPendente) => TIPOS_DOCUMENTO_PJ.includes(d.tipoDocumento);

/** Documentos que valem no envio: os de PF só no cliente PF, os de PJ só de empresas que continuam no formulário */
export const documentosValidos = (f: ClienteFormState, docs: DocumentoPendente[]) =>
    docs.filter(d => ehDocumentoPJ(d)
        ? f.empresas.some(e => e.chave === d.empresa)
        : f.tipo === 'PF');

/** Valida nome, CPF e RG da pessoa. `quem` completa a mensagem, como "do cliente". */
export function validarPessoa(p: PessoaForm, quem: string, rgPendente: boolean): string | null {
    if (!p.nome.trim()) return `Informe o nome completo ${quem}.`;
    if (somenteDigitos(p.cpf).length !== 11) return `Informe um CPF válido com 11 dígitos ${quem}.`;
    if (p.rgNumero.trim()) {
        if (!p.rgOrgao.trim() || !p.rgUf) return `Informe o órgão emissor e a UF do RG ${quem}.`;
        if (!p.rgDataEmissao) return `Informe a data de emissão do RG ${quem}.`;
    } else if (rgPendente) {
        return `Informe os dados do RG ${quem} para anexar a cópia do documento.`;
    }
    if (p.contato.trim() && !p.meioContatoId) return `Escolha o canal do contato ${quem}.`;
    return null;
}

/**
 * Validações espelhando o backend (ADR 010). Retorna a primeira mensagem de erro, ou null se o formulário for válido.
 */
export function validarClienteForm(f: ClienteFormState, tiposPendentesPF: TipoDocumento[]): string | null {
    if (f.tipo === 'PF') {
        const erro = validarPessoa(f, 'do cliente', tiposPendentesPF.includes('RG'));
        if (erro) return erro;
    } else if (f.empresas.length === 0) {
        return 'Cliente pessoa jurídica precisa de ao menos uma empresa.';
    }

    if (!f.email.trim() && !somenteDigitos(f.celular)) return 'Informe o e-mail ou o celular do cliente.';

    const cnpjs = new Set<string>();
    for (const [indice, e] of f.empresas.entries()) {
        const qual = e.razaoSocial.trim() || `Empresa ${indice + 1}`;
        const cnpj = somenteDigitos(e.cnpj);
        if (cnpj.length !== 14) return `${qual}: informe um CNPJ válido com 14 dígitos.`;
        if (cnpjs.has(cnpj)) return `${qual}: o CNPJ ${e.cnpj} aparece duas vezes.`;
        cnpjs.add(cnpj);
        if (!e.razaoSocial.trim()) return `Empresa ${indice + 1}: a razão social é obrigatória.`;
        if (e.contato.trim() && !e.meioContatoId) return `${qual}: escolha o canal do contato.`;
        if (e.representante === 'CLIENTE' && f.tipo !== 'PF') return `${qual}: cliente sem pessoa física não pode ser o representante.`;
        if (e.representante === 'OUTRA') {
            const erro = validarPessoa(e.outro, `do representante de ${qual}`, false);
            if (erro) return erro;
        }
    }

    return null;
}

/** `comContato`: envia canal e contato. O titular do cliente usa o e-mail e o celular do cliente. */
export function pessoaParaPayload(p: PessoaForm, copiaRg: boolean, comContato = false): IPessoaFisica {
    const rg: IRg | null = p.rgNumero.trim()
        ? {
            rg: p.rgNumero.trim(),
            copiaRg,
            uf: p.rgUf,
            orgao: p.rgOrgao.trim(),
            dataEmissao: new Date(p.rgDataEmissao).toISOString(),
        }
        : null;
    return {
        cpf: somenteDigitos(p.cpf),
        nome: p.nome.trim(),
        dataNascimento: inputDateParaIso(p.dataNascimento),
        estadoCivilId: Number(p.estadoCivilId) || 1,
        ...(rg && { rg }),
        ...(comContato && { meioContatoId: Number(p.meioContatoId) || null, contato: textoOuNulo(p.contato) }),
    };
}

export const textoOuNulo = (valor: string) => valor.trim() || null;

function empresaParaPayload(e: EmpresaForm): EmpresaPayload {
    return {
        ...(e.id && { id: e.id }),
        cnpj: somenteDigitos(e.cnpj),
        razaoSocial: e.razaoSocial.trim(),
        nomeFantasia: textoOuNulo(e.nomeFantasia),
        ramoAtividade: textoOuNulo(e.ramoAtividade),
        contratoSocial: textoOuNulo(e.contratoSocial),
        contatoNome: textoOuNulo(e.contatoNome),
        meioContatoId: Number(e.meioContatoId) || null,
        contato: textoOuNulo(e.contato),
        representanteCargo: e.representante === 'NENHUM' ? null : textoOuNulo(e.representanteCargo),
        ...(e.representante === 'CLIENTE' && { representanteEhCliente: true }),
        ...(e.representante === 'OUTRA' && { representante: pessoaParaPayload(e.outro, false, true) }),
        ...(e.representante === 'NENHUM' && { representanteId: null }),
    };
}

/**
 * Monta o payload enviado ao backend. As flags de cópia não são enviadas aqui
 * (exceto copiaRg, exigida pelo upsert do RG): elas só são marcadas após o upload.
 */
export function formParaPayload(f: ClienteFormState, copias: CopiasPF, leadId?: number): ClientePayload {
    return {
        email: f.email.trim() || null,
        celular: somenteDigitos(f.celular) || null,
        telefone: somenteDigitos(f.telefone) || null,
        ...(f.tipo === 'PF' && { pf: pessoaParaPayload(f, copias.RG) }),
        pessoasJuridicas: f.empresas.map(empresaParaPayload),
        ...(leadId && { leadId }),
    };
}
