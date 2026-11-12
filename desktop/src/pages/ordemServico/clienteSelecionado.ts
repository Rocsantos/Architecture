import { nomeDoCliente, type ClienteResponse, type IImovelCliente } from '../../services/clientes.service';
import type { IClienteResumoOS, OrdemServicoResponse } from '../../services/ordensServico.service';
import { formatarCnpj, formatarCpf, formatarTelefone } from '../../utils/formatters';

/** Empresa do cliente que pode ser contratante (ADR 010) */
export interface EmpresaSelecionavel {
    id: number;
    razaoSocial: string;
    cnpj: string;
    /** Nome do representante legal. `null`: sem representante. `undefined`: não carregado (resumo). */
    representante?: string | null;
}

/** Dados do cliente exibidos/usados nos formulários de OS e de contrato */
export interface ClienteSelecionado {
    id: number;
    nome: string;
    /** CPF ou, no cliente só PJ, o CNPJ da primeira empresa, formatado */
    documento: string;
    /** E-mail ou, sem ele, o celular */
    contato: string;
    /** Representante legal da empresa, quando o cliente é só PJ */
    representante?: string;
    /** Pessoa física do cliente. Nula no cliente só PJ: o contrato precisa sair em nome de uma empresa. */
    pessoaFisica: { nome: string } | null;
    empresas: EmpresaSelecionavel[];
    imoveis: IImovelCliente[];
}

type ClienteBase = Pick<IClienteResumoOS, 'id' | 'email'> & {
    pf: { nome: string; cpf: string } | null;
    celular?: string | null;
    pessoasJuridicas: { pj: { id: number; razaoSocial: string; cnpj: string; representante?: { nome: string } | null } }[];
};

/** Base comum à ficha completa e ao resumo embutido em OS e contrato */
function selecao(c: ClienteBase, imoveis: IImovelCliente[], completo: boolean): ClienteSelecionado {
    const primeira = c.pessoasJuridicas[0]?.pj;
    return {
        id: c.id,
        nome: nomeDoCliente(c),
        documento: c.pf ? `CPF ${formatarCpf(c.pf.cpf)}` : primeira ? `CNPJ ${formatarCnpj(primeira.cnpj)}` : '',
        contato: c.email || (c.celular ? formatarTelefone(c.celular) : '') || 'sem contato',
        representante: !c.pf ? primeira?.representante?.nome : undefined,
        pessoaFisica: c.pf ? { nome: c.pf.nome } : null,
        empresas: c.pessoasJuridicas.map(({ pj }) => ({
            id: pj.id,
            razaoSocial: pj.razaoSocial,
            cnpj: pj.cnpj,
            ...(completo && { representante: pj.representante?.nome ?? null }),
        })),
        imoveis,
    };
}

export const clienteParaSelecao = (c: ClienteResponse): ClienteSelecionado =>
    selecao(c, (c.imoveis ?? []).filter(i => i.ativo !== false), true);

/** Resumo embutido em OS e contrato, quando a ficha completa não pôde ser carregada */
export const resumoParaSelecao = (cliente: IClienteResumoOS, imoveis: IImovelCliente[]): ClienteSelecionado =>
    selecao(cliente, imoveis, false);

/** Fallback a partir do resumo embutido na OS (quando o cliente não pôde ser carregado) */
export const resumoOsParaSelecao = (os: OrdemServicoResponse): ClienteSelecionado =>
    resumoParaSelecao(os.cliente, os.imovel ? [os.imovel] : []);

export const descreverImovel = ({ endereco: e }: IImovelCliente) =>
    `${e.logradouro}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ''} - ${e.bairro}, ${e.cidade}/${e.estado}`;
