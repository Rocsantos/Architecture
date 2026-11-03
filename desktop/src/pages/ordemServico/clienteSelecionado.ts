import type { ClienteResponse, IImovelCliente } from '../../services/clientes.service';
import type { OrdemServicoResponse } from '../../services/ordensServico.service';
import { formatarCnpj, formatarCpf } from '../../utils/formatters';

/** Dados do cliente exibidos/usados no formulário de OS */
export interface ClienteSelecionado {
    id: number;
    nome: string;
    /** CPF ou CNPJ formatado */
    documento: string;
    email: string;
    /** Representante legal, quando o cliente é PJ */
    representante?: string;
    imoveis: IImovelCliente[];
}

export function clienteParaSelecao(c: ClienteResponse): ClienteSelecionado {
    const ehPJ = Boolean(c.pjId && c.pj);
    return {
        id: c.id,
        nome: (ehPJ ? c.pj?.razaoSocial : c.pf?.nome) || c.email,
        documento: ehPJ ? `CNPJ ${formatarCnpj(c.pj?.cnpj)}` : `CPF ${formatarCpf(c.pf?.cpf)}`,
        email: c.email,
        representante: ehPJ ? c.pf?.nome : undefined,
        imoveis: (c.imoveis ?? []).filter(i => i.ativo !== false),
    };
}

/** Fallback a partir do resumo embutido na OS (quando o cliente não pôde ser carregado) */
export function resumoOsParaSelecao(os: OrdemServicoResponse): ClienteSelecionado {
    const { cliente } = os;
    return {
        id: cliente.id,
        nome: cliente.pj?.razaoSocial || cliente.pf.nome,
        documento: cliente.pj ? `CNPJ ${formatarCnpj(cliente.pj.cnpj)}` : `CPF ${formatarCpf(cliente.pf.cpf)}`,
        email: cliente.email,
        representante: cliente.pj ? cliente.pf.nome : undefined,
        imoveis: os.imovel ? [os.imovel] : [],
    };
}

export const descreverImovel = ({ endereco: e }: IImovelCliente) =>
    `${e.logradouro}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ''} - ${e.bairro}, ${e.cidade}/${e.estado}`;
