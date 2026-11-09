import { createHash } from 'node:crypto';

/** Campo de mesclagem aceito nos modelos, nas versões e nos aditivos: `{{chave}}` */
export interface CampoMesclagem {
    chave: string;
    descricao: string;
    exemplo: string;
}

export const CAMPOS_MESCLAGEM: CampoMesclagem[] = [
    { chave: 'cliente.nome', descricao: 'Razão social, se o cliente tem PJ, ou nome da pessoa física', exemplo: 'Maria da Silva' },
    { chave: 'cliente.documento', descricao: 'CNPJ, se o cliente tem PJ, ou CPF', exemplo: '123.456.789-00' },
    { chave: 'cliente.cpf', descricao: 'CPF da pessoa física (titular ou representante)', exemplo: '123.456.789-00' },
    { chave: 'cliente.rg', descricao: 'RG com órgão emissor e UF', exemplo: '12.345.678-9 SSP/SP' },
    { chave: 'cliente.estadoCivil', descricao: 'Estado civil da pessoa física', exemplo: 'Casada' },
    { chave: 'cliente.cnpj', descricao: 'CNPJ, vazio se o cliente não tem PJ', exemplo: '12.345.678/0001-90' },
    { chave: 'cliente.razaoSocial', descricao: 'Razão social, vazia se o cliente não tem PJ', exemplo: 'Silva Arquitetura Ltda' },
    { chave: 'cliente.representante', descricao: 'Nome do representante legal, vazio se o cliente não tem PJ', exemplo: 'Maria da Silva' },
    { chave: 'cliente.email', descricao: 'E-mail do cliente', exemplo: 'maria@email.com' },
    { chave: 'cliente.telefone', descricao: 'Celular ou, na falta dele, telefone', exemplo: '(11) 98765-4321' },
    { chave: 'imovel.endereco', descricao: 'Endereço completo do imóvel', exemplo: 'Rua das Flores, 123 (apto 4) - Centro, São Paulo/SP, CEP 01001-000' },
    { chave: 'imovel.cidade', descricao: 'Cidade do imóvel', exemplo: 'São Paulo' },
    { chave: 'imovel.estado', descricao: 'UF do imóvel', exemplo: 'SP' },
    { chave: 'imovel.cep', descricao: 'CEP do imóvel', exemplo: '01001-000' },
    { chave: 'contrato.numero', descricao: 'Número do contrato no sistema', exemplo: '42' },
    { chave: 'contrato.titulo', descricao: 'Título do contrato', exemplo: 'Reforma da residência' },
    { chave: 'contrato.servicos', descricao: 'Tipos de serviço do contrato, em lista', exemplo: 'Projeto Arquitetônico e Projeto Elétrico' },
    { chave: 'data.hoje', descricao: 'Data em que a versão ou o aditivo é gerado, por extenso', exemplo: '9 de novembro de 2026' },
];

const CHAVES = new Set(CAMPOS_MESCLAGEM.map(c => c.chave));
const PADRAO_CAMPO = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Dados do contrato lidos do banco para preencher os campos */
export interface ContratoParaMesclagem {
    id: number;
    titulo: string;
    cliente: {
        email: string;
        celular: string | null;
        telefone: string | null;
        pf: {
            nome: string;
            cpf: string;
            rg: { rg: string; orgao: string; uf: string } | null;
            estadocivil: { desc: string } | null;
        };
        pj: { razaoSocial: string; cnpj: string } | null;
    };
    imovel: {
        endereco: {
            logradouro: string;
            numero: string;
            complemento: string | null;
            bairro: string;
            cidade: string;
            estado: string;
            cep: string;
        };
    };
    tiposServico: { tipoServico: { titulo: string } }[];
}

const digitos = (valor: string) => valor.replace(/\D/g, '');

/** Aplica a máscara se o valor tiver a quantidade de dígitos esperada. Senão, devolve como está. */
function mascarar(valor: string, tamanho: number, padrao: RegExp, troca: string) {
    const d = digitos(valor);
    return d.length === tamanho ? d.replace(padrao, troca) : valor;
}

export const formatarCpf = (cpf: string) => mascarar(cpf, 11, /^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
export const formatarCnpj = (cnpj: string) => mascarar(cnpj, 14, /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
export const formatarCep = (cep: string) => mascarar(cep, 8, /^(\d{5})(\d{3})$/, '$1-$2');

export function formatarTelefone(telefone: string) {
    const d = digitos(telefone);
    if (d.length === 11) return d.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    if (d.length === 10) return d.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
    return telefone.trim();
}

/** "A", "A e B", "A, B e C" */
export function listarEmTexto(itens: string[]) {
    if (itens.length <= 1) return itens.join('');
    return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** Data por extenso no fuso do escritório, independente do fuso do container */
export const dataPorExtenso = (data: Date) =>
    new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(data);

/** Valor de cada campo de `CAMPOS_MESCLAGEM` para um contrato */
export function valoresMesclagem(contrato: ContratoParaMesclagem, hoje: Date = new Date()): Record<string, string> {
    const { cliente, imovel: { endereco: e } } = contrato;
    const { pf, pj } = cliente;
    return {
        'cliente.nome': pj?.razaoSocial ?? pf.nome,
        'cliente.documento': pj ? formatarCnpj(pj.cnpj) : formatarCpf(pf.cpf),
        'cliente.cpf': formatarCpf(pf.cpf),
        'cliente.rg': pf.rg ? `${pf.rg.rg.trim()} ${pf.rg.orgao.trim()}/${pf.rg.uf}` : '',
        'cliente.estadoCivil': pf.estadocivil?.desc ?? '',
        'cliente.cnpj': pj ? formatarCnpj(pj.cnpj) : '',
        'cliente.razaoSocial': pj?.razaoSocial ?? '',
        'cliente.representante': pj ? pf.nome : '',
        'cliente.email': cliente.email,
        'cliente.telefone': formatarTelefone(cliente.celular || cliente.telefone || ''),
        'imovel.endereco':
            `${e.logradouro}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ''} - ${e.bairro}, ` +
            `${e.cidade}/${e.estado}, CEP ${formatarCep(e.cep)}`,
        'imovel.cidade': e.cidade,
        'imovel.estado': e.estado,
        'imovel.cep': formatarCep(e.cep),
        'contrato.numero': String(contrato.id),
        'contrato.titulo': contrato.titulo,
        'contrato.servicos': listarEmTexto(contrato.tiposServico.map(t => t.tipoServico.titulo)),
        'data.hoje': dataPorExtenso(hoje),
    };
}

/** Chaves usadas no texto que não existem em `CAMPOS_MESCLAGEM`, sem repetição */
export function camposDesconhecidos(texto: string): string[] {
    const usados = [...texto.matchAll(PADRAO_CAMPO)].map(m => m[1]);
    return [...new Set(usados.filter(chave => !CHAVES.has(chave)))];
}

/** Troca cada `{{chave}}` pelo valor. Chave sem valor fica como está. */
export const mesclar = (texto: string, valores: Record<string, string>) =>
    texto.replace(PADRAO_CAMPO, (original, chave: string) => valores[chave] ?? original);

/** SHA-256 do texto selado, em hexadecimal (64 caracteres) */
export const hashDoTexto = (texto: string) => createHash('sha256').update(texto, 'utf8').digest('hex');
