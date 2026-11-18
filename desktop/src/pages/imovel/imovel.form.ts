import { TIPOS_DOCUMENTO_IMOVEL, type DocumentoPendente, type TipoDocumento } from '../../services/documentos.service';
import type { IImovel, ImovelCompleto, ImovelPayload } from '../../services/imoveis.service';
import { somenteDigitos } from '../../utils/formatters';
import { pessoaInicial, pessoaParaForm, pessoaParaPayload, textoOuNulo, validarPessoa, type PessoaForm } from '../cliente/cliente.form';

/** Quem é o proprietário (ADR 011): ninguém informado, o cliente, uma empresa do cliente ou um terceiro */
export type OpcaoProprietario = 'NENHUM' | 'CLIENTE' | 'EMPRESA_CLIENTE' | 'OUTRA_PF' | 'OUTRA_PJ';

export interface EmpresaProprietariaForm {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string;
}

export interface ImovelForm {
    tipoImovelId: string;
    cep: string;
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    estado: string;
    /** Em m², com vírgula ou ponto */
    areaTotal: string;
    areaUtil: string;
    proprietario: OpcaoProprietario;
    /** CNPJ da empresa do cliente que é a proprietária: vale antes e depois de salvar o cliente */
    empresaClienteCnpj: string;
    outraPf: PessoaForm;
    /** Cópia do RG já arquivada da pessoa proprietária: o upsert do RG precisa repetir a flag */
    outraPfCopiaRg: boolean;
    outraPj: EmpresaProprietariaForm;
    /** Canal do contato do proprietário (MeioContato) */
    meioContatoId: string;
    contato: string;
}

/** Campos simples do formulário, alterados pelo nome do input */
export type CampoImovel = Exclude<keyof ImovelForm, 'outraPf' | 'outraPj' | 'outraPfCopiaRg' | 'proprietario'>;

/** Cliente de onde a modal é aberta. No cadastro de cliente, a PF e as empresas ainda podem não ter id. */
export interface ContextoClienteImovel {
    /** Pessoa física do cliente; nula no cliente só PJ */
    pessoaFisica: { id?: number | null; nome: string } | null;
    empresas: { id?: number; cnpj: string; razaoSocial: string }[];
}

/** Ids do cliente já salvo, para gravar "o próprio cliente" e "empresa do cliente" */
export interface IdsCliente {
    pfId: number | null;
    empresas: { id: number; cnpj: string }[];
}

/** O que a modal devolve: dados para gravar ou um imóvel já cadastrado para vincular ao cliente */
export type ResultadoImovelModal =
    | { tipo: 'form'; form: ImovelForm; documentos: DocumentoPendente[] }
    | { tipo: 'vincular'; imovel: IImovel };

export const imovelFormInicial: ImovelForm = {
    tipoImovelId: '',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    estado: 'SP',
    areaTotal: '',
    areaUtil: '',
    proprietario: 'NENHUM',
    empresaClienteCnpj: '',
    outraPf: pessoaInicial,
    outraPfCopiaRg: false,
    outraPj: { cnpj: '', razaoSocial: '', nomeFantasia: '' },
    meioContatoId: '',
    contato: '',
};

/** Documentos do proprietário terceiro: pessoa física ou empresa */
const DOCUMENTOS_DO_DONO: Record<OpcaoProprietario, TipoDocumento[]> = {
    NENHUM: [],
    CLIENTE: [],
    EMPRESA_CLIENTE: [],
    OUTRA_PF: ['CPF', 'RG'],
    OUTRA_PJ: ['CNPJ', 'CONTRATO_SOCIAL'],
};

/** Documentos que valem no envio: os do imóvel e os do proprietário escolhido */
export const documentosValidosImovel = (f: ImovelForm, docs: DocumentoPendente[]) =>
    docs.filter(d => TIPOS_DOCUMENTO_IMOVEL.includes(d.tipoDocumento) || DOCUMENTOS_DO_DONO[f.proprietario].includes(d.tipoDocumento));

/** "250,5" ou "250.50" vira texto do input com vírgula */
const areaParaForm = (area: string | null) => (area === null ? '' : String(Number(area)).replace('.', ','));

/**
 * Lê a área digitada em m². Aceita "1.250,5", "1250,5" e "1250.5".
 * Devolve `null` se vazio e `undefined` se não for um número válido com até 2 casas.
 */
export function lerArea(valor: string): number | null | undefined {
    const texto = valor.trim();
    if (!texto) return null;
    const normalizado = texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto;
    if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return undefined;
    return Number(normalizado);
}

/** Imóvel do banco no formato do formulário. O contexto diz se o proprietário é o cliente ou uma empresa dele. */
export function imovelParaForm(i: ImovelCompleto, contexto: ContextoClienteImovel): ImovelForm {
    let proprietario: OpcaoProprietario = 'NENHUM';
    let empresaClienteCnpj = '';
    if (i.proprietarioPfId) {
        proprietario = contexto.pessoaFisica?.id === i.proprietarioPfId ? 'CLIENTE' : 'OUTRA_PF';
    } else if (i.proprietarioPjId) {
        const empresa = contexto.empresas.find(e => e.id === i.proprietarioPjId);
        proprietario = empresa ? 'EMPRESA_CLIENTE' : 'OUTRA_PJ';
        empresaClienteCnpj = empresa ? somenteDigitos(empresa.cnpj) : '';
    }
    const pj = i.proprietarioPj;
    return {
        tipoImovelId: i.tipoImovelId ? String(i.tipoImovelId) : '',
        cep: i.cep,
        logradouro: i.logradouro,
        numero: i.numero,
        complemento: i.complemento || '',
        bairro: i.bairro,
        cidade: i.cidade,
        estado: i.estado,
        areaTotal: areaParaForm(i.areaTotal),
        areaUtil: areaParaForm(i.areaUtil),
        proprietario,
        empresaClienteCnpj,
        outraPf: proprietario === 'OUTRA_PF' ? pessoaParaForm(i.proprietarioPf) : pessoaInicial,
        outraPfCopiaRg: proprietario === 'OUTRA_PF' && Boolean(i.proprietarioPf?.rg?.copiaRg),
        outraPj: proprietario === 'OUTRA_PJ' && pj
            ? { cnpj: pj.cnpj, razaoSocial: pj.razaoSocial, nomeFantasia: pj.nomeFantasia || '' }
            : imovelFormInicial.outraPj,
        meioContatoId: i.proprietarioMeioContatoId ? String(i.proprietarioMeioContatoId) : '',
        contato: i.proprietarioContato || '',
    };
}

/** Validações espelhando o backend. Retorna a primeira mensagem de erro, ou null se o formulário for válido. */
export function validarImovelForm(f: ImovelForm, contexto: ContextoClienteImovel, docs: DocumentoPendente[]): string | null {
    if (!f.tipoImovelId) return 'Escolha o tipo do imóvel.';
    if (somenteDigitos(f.cep).length !== 8) return 'Informe o CEP com 8 dígitos.';
    if (!f.logradouro.trim() || !f.numero.trim() || !f.bairro.trim() || !f.cidade.trim()) {
        return 'Preencha logradouro, número, bairro e cidade.';
    }
    if (lerArea(f.areaTotal) === undefined) return 'A área total deve ser um número em m², com até 2 casas decimais.';
    if (lerArea(f.areaUtil) === undefined) return 'A área útil deve ser um número em m², com até 2 casas decimais.';

    switch (f.proprietario) {
        case 'CLIENTE':
            if (!contexto.pessoaFisica) return 'Cliente sem pessoa física não pode ser o proprietário. Escolha uma empresa do cliente.';
            break;
        case 'EMPRESA_CLIENTE':
            if (!contexto.empresas.some(e => somenteDigitos(e.cnpj) === f.empresaClienteCnpj)) {
                return 'Escolha a empresa do cliente que é a proprietária.';
            }
            break;
        case 'OUTRA_PF': {
            const rgPendente = docs.some(d => d.tipoDocumento === 'RG');
            const erro = validarPessoa(f.outraPf, 'do proprietário', rgPendente);
            if (erro) return erro;
            break;
        }
        case 'OUTRA_PJ':
            if (somenteDigitos(f.outraPj.cnpj).length !== 14) return 'Informe um CNPJ válido com 14 dígitos da empresa proprietária.';
            if (!f.outraPj.razaoSocial.trim()) return 'Informe a razão social da empresa proprietária.';
            break;
    }

    if (f.contato.trim() && !f.meioContatoId) return 'Escolha o canal do contato do proprietário.';
    return null;
}

/** Monta o corpo de POST e PUT /imovel. "O próprio cliente" e "empresa do cliente" usam os ids do cliente salvo. */
export function imovelParaPayload(f: ImovelForm, ids: IdsCliente): ImovelPayload {
    let dono: Pick<ImovelPayload, 'proprietarioPfId' | 'proprietarioPjId' | 'proprietarioPf' | 'proprietarioPj'> = {
        proprietarioPfId: null,
        proprietarioPjId: null,
    };
    switch (f.proprietario) {
        case 'CLIENTE':
            if (!ids.pfId) throw new Error('O cliente não tem pessoa física para ser o proprietário do imóvel.');
            dono = { ...dono, proprietarioPfId: ids.pfId };
            break;
        case 'EMPRESA_CLIENTE': {
            const empresa = ids.empresas.find(e => somenteDigitos(e.cnpj) === f.empresaClienteCnpj);
            if (!empresa) throw new Error('A empresa proprietária não está entre as empresas do cliente.');
            dono = { ...dono, proprietarioPjId: empresa.id };
            break;
        }
        case 'OUTRA_PF':
            dono = { ...dono, proprietarioPf: pessoaParaPayload(f.outraPf, f.outraPfCopiaRg) };
            break;
        case 'OUTRA_PJ':
            dono = {
                ...dono,
                proprietarioPj: {
                    cnpj: somenteDigitos(f.outraPj.cnpj),
                    razaoSocial: f.outraPj.razaoSocial.trim(),
                    nomeFantasia: textoOuNulo(f.outraPj.nomeFantasia),
                },
            };
            break;
    }

    return {
        tipoImovelId: Number(f.tipoImovelId),
        cep: somenteDigitos(f.cep),
        estado: f.estado,
        cidade: f.cidade.trim(),
        bairro: f.bairro.trim(),
        logradouro: f.logradouro.trim(),
        numero: f.numero.trim(),
        complemento: textoOuNulo(f.complemento),
        areaTotal: lerArea(f.areaTotal) ?? null,
        areaUtil: lerArea(f.areaUtil) ?? null,
        ...dono,
        proprietarioMeioContatoId: Number(f.meioContatoId) || null,
        proprietarioContato: textoOuNulo(f.contato),
    };
}

/** Endereço do formulário no formato de `descreverImovel` */
export const enderecoDoForm = (f: ImovelForm) => ({
    logradouro: f.logradouro.trim(),
    numero: f.numero.trim(),
    complemento: f.complemento.trim() || null,
    bairro: f.bairro.trim(),
    cidade: f.cidade.trim(),
    estado: f.estado,
});
