import { createHash } from 'node:crypto';
import { agruparTiposMarcados } from '../projeto/tipoServico/arvoreTipos.js';

/** Campos do briefing do contrato: {{briefing.<chave do campo>}} (ADR 016) */
export const PREFIXO_BRIEFING = 'briefing.';
const CHAVE_DO_BRIEFING = /^briefing\.[a-z][a-zA-Z0-9_]*$/;

/** Campo de mesclagem aceito nos modelos, nas versões e nos aditivos: `{{chave}}` */
export interface CampoMesclagem {
    chave: string;
    descricao: string;
    exemplo: string;
}

export const CAMPOS_MESCLAGEM: CampoMesclagem[] = [
    { chave: 'cliente.nome', descricao: 'Razão social, se o contrato é em nome de empresa, ou nome da pessoa física', exemplo: 'Maria da Silva' },
    { chave: 'cliente.documento', descricao: 'CNPJ, se o contrato é em nome de empresa, ou CPF', exemplo: '123.456.789-00' },
    { chave: 'cliente.cpf', descricao: 'CPF de quem assina: o titular ou o representante da empresa', exemplo: '123.456.789-00' },
    { chave: 'cliente.rg', descricao: 'RG de quem assina, com órgão emissor e UF', exemplo: '12.345.678-9 SSP/SP' },
    { chave: 'cliente.estadoCivil', descricao: 'Estado civil de quem assina', exemplo: 'Casada' },
    { chave: 'cliente.cnpj', descricao: 'CNPJ, vazio se o contrato não é em nome de empresa', exemplo: '12.345.678/0001-90' },
    { chave: 'cliente.razaoSocial', descricao: 'Razão social, vazia se o contrato não é em nome de empresa', exemplo: 'Silva Arquitetura Ltda' },
    { chave: 'cliente.representante', descricao: 'Nome do representante legal da empresa, vazio se o contrato não é em nome de empresa', exemplo: 'Maria da Silva' },
    { chave: 'cliente.representanteCargo', descricao: 'Cargo do representante na empresa, vazio se o contrato não é em nome de empresa', exemplo: 'Sócia-Administradora' },
    { chave: 'cliente.email', descricao: 'E-mail do cliente', exemplo: 'maria@email.com' },
    { chave: 'cliente.telefone', descricao: 'Celular ou, na falta dele, telefone', exemplo: '(11) 98765-4321' },
    { chave: 'imovel.endereco', descricao: 'Endereço completo do primeiro imóvel do contrato', exemplo: 'Rua das Flores, 123 (apto 4) - Centro, São Paulo/SP, CEP 01001-000' },
    { chave: 'imovel.cidade', descricao: 'Cidade do primeiro imóvel do contrato', exemplo: 'São Paulo' },
    { chave: 'imovel.estado', descricao: 'UF do primeiro imóvel do contrato', exemplo: 'SP' },
    { chave: 'imovel.cep', descricao: 'CEP do primeiro imóvel do contrato', exemplo: '01001-000' },
    {
        chave: 'imoveis.lista',
        descricao: 'Todos os imóveis do contrato, numerados, um por linha, com os tipos de serviço de cada um',
        exemplo: '1) Rua das Flores, 123 - Centro, São Paulo/SP, CEP 01001-000: Arquitetura Residencial (Projeto Básico)',
    },
    { chave: 'contrato.numero', descricao: 'Número do contrato no sistema', exemplo: '42' },
    { chave: 'contrato.titulo', descricao: 'Título do contrato', exemplo: 'Reforma da residência' },
    { chave: 'contrato.servicos', descricao: 'Tipos de serviço de todos os imóveis do contrato, em lista, com os filhos marcados entre parênteses', exemplo: 'Arquitetura Residencial (Projeto Básico e 3D) e Projeto Elétrico' },
    { chave: 'data.hoje', descricao: 'Data em que a versão ou o aditivo é gerado, por extenso', exemplo: '9 de novembro de 2026' },
    {
        chave: `${PREFIXO_BRIEFING}chave`,
        descricao: 'Resposta do campo do briefing de onde o contrato nasceu: troque "chave" pela chave do campo no modelo de briefing. ' +
            'Num grupo repetível, traz a resposta de cada repetição. Vazio se o contrato não tem briefing',
        exemplo: '{{briefing.quartos}} → Casa 1: 3; Casa 2: 2',
    },
];

const CHAVES = new Set(CAMPOS_MESCLAGEM.map(c => c.chave));
const PADRAO_CAMPO = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Pessoa física que assina: o titular ou o representante da empresa */
interface PessoaParaMesclagem {
    nome: string;
    cpf: string;
    rg: { rg: string; orgao: string; uf: string } | null;
    estadocivil: { desc: string } | null;
}

/** Dados do contrato lidos do banco para preencher os campos */
export interface ContratoParaMesclagem {
    id: number;
    titulo: string;
    cliente: {
        email: string | null;
        celular: string | null;
        telefone: string | null;
        pf: PessoaParaMesclagem | null;
    };
    /** Empresa contratante. Vazia: contrato em nome da pessoa física do cliente (ADR 010) */
    pj: {
        razaoSocial: string;
        cnpj: string;
        representanteCargo: string | null;
        representante: PessoaParaMesclagem | null;
    } | null;
    /** Imóveis na ordem do contrato, cada um com os seus tipos de serviço (ADR 016) */
    imoveis: ImovelParaMesclagem[];
}

/** Imóvel do contrato. O endereço fica no próprio imóvel (ADR 011) */
export interface ImovelParaMesclagem {
    imovel: {
        logradouro: string;
        numero: string;
        complemento: string | null;
        bairro: string;
        cidade: string;
        estado: string;
        cep: string;
    };
    /** `referentes`: os pais do tipo no catálogo, para agrupar os filhos marcados (ADR 012) */
    tiposServico: TipoParaMesclagem[];
}

type TipoParaMesclagem = { tipoServico: { id: number; titulo: string; referentes?: { servicoPaiId: number }[] } };

/** Endereço numa linha: "Rua das Flores, 123 (apto 4) - Centro, São Paulo/SP, CEP 01001-000" */
export const enderecoEmTexto = (e: ImovelParaMesclagem['imovel']) =>
    `${e.logradouro}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ''} - ${e.bairro}, ` +
    `${e.cidade}/${e.estado}, CEP ${formatarCep(e.cep)}`;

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

/** RG com órgão emissor e UF: "12.345.678-9 SSP/SP" */
export const formatarRg = (rg: { rg: string; orgao: string; uf: string }) => `${rg.rg.trim()} ${rg.orgao.trim()}/${rg.uf}`;

/** "A", "A e B", "A, B e C" */
export function listarEmTexto(itens: string[]) {
    if (itens.length <= 1) return itens.join('');
    return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`;
}

/** Tipos marcados em texto, como no checklist: "Arquitetura Residencial (Projeto Básico e 3D) e Projeto Elétrico" */
export function servicosEmTexto(tiposServico: TipoParaMesclagem[]) {
    // Um tipo marcado em dois imóveis aparece uma vez
    const unicos = [...new Map(tiposServico.map(t => [t.tipoServico.id, t])).values()];
    const arvore = agruparTiposMarcados(unicos.map(({ tipoServico: t }) => ({
        id: t.id,
        titulo: t.titulo,
        paisIds: t.referentes?.map(r => r.servicoPaiId) ?? [],
    })));
    return listarEmTexto(arvore.filter(n => !n.pai).map(({ tipo }) => {
        const filhos = arvore.filter(n => n.pai?.id === tipo.id).map(n => n.tipo.titulo);
        return filhos.length ? `${tipo.titulo} (${listarEmTexto(filhos)})` : tipo.titulo;
    }));
}

/** Data por extenso no fuso do escritório, independente do fuso do container */
export const dataPorExtenso = (data: Date) =>
    new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(data);

/**
 * Valor de cada campo de `CAMPOS_MESCLAGEM` para um contrato. `briefing`: os campos {{briefing.chave}}
 * já formatados, do briefing de onde o contrato nasceu (ADR 016).
 */
export function valoresMesclagem(
    contrato: ContratoParaMesclagem, hoje: Date = new Date(), briefing: Record<string, string> = {},
): Record<string, string> {
    const { cliente, pj } = contrato;
    const primeiro = contrato.imoveis[0]?.imovel;
    const pf = cliente.pf;
    // Quem assina: o representante, se o contrato é em nome de empresa, ou o titular
    const pessoa = pj ? pj.representante : pf;
    return {
        'cliente.nome': pj?.razaoSocial ?? pf?.nome ?? '',
        'cliente.documento': pj ? formatarCnpj(pj.cnpj) : pf ? formatarCpf(pf.cpf) : '',
        'cliente.cpf': pessoa ? formatarCpf(pessoa.cpf) : '',
        'cliente.rg': pessoa?.rg ? formatarRg(pessoa.rg) : '',
        'cliente.estadoCivil': pessoa?.estadocivil?.desc ?? '',
        'cliente.cnpj': pj ? formatarCnpj(pj.cnpj) : '',
        'cliente.razaoSocial': pj?.razaoSocial ?? '',
        'cliente.representante': pj?.representante?.nome ?? '',
        'cliente.representanteCargo': pj?.representanteCargo ?? '',
        'cliente.email': cliente.email ?? '',
        'cliente.telefone': formatarTelefone(cliente.celular || cliente.telefone || ''),
        'imovel.endereco': primeiro ? enderecoEmTexto(primeiro) : '',
        'imovel.cidade': primeiro?.cidade ?? '',
        'imovel.estado': primeiro?.estado ?? '',
        'imovel.cep': primeiro ? formatarCep(primeiro.cep) : '',
        'imoveis.lista': contrato.imoveis
            .map(({ imovel, tiposServico }, i) => `${i + 1}) ${enderecoEmTexto(imovel)}: ${servicosEmTexto(tiposServico)}`)
            .join('\n'),
        'contrato.numero': String(contrato.id),
        'contrato.titulo': contrato.titulo,
        'contrato.servicos': servicosEmTexto(contrato.imoveis.flatMap(i => i.tiposServico)),
        'data.hoje': dataPorExtenso(hoje),
        ...briefing,
    };
}

/** Chaves usadas no texto que não existem em `CAMPOS_MESCLAGEM`, sem repetição */
export function camposDesconhecidos(texto: string): string[] {
    const usados = [...texto.matchAll(PADRAO_CAMPO)].map(m => m[1]);
    return [...new Set(usados.filter(chave => !CHAVES.has(chave) && !CHAVE_DO_BRIEFING.test(chave)))];
}

/**
 * Troca cada `{{chave}}` pelo valor. Chave sem valor fica como está, menos a do briefing:
 * sem briefing ou sem resposta, ela fica vazia.
 */
export const mesclar = (texto: string, valores: Record<string, string>) =>
    texto.replace(PADRAO_CAMPO, (original, chave: string) =>
        valores[chave] ?? (chave.startsWith(PREFIXO_BRIEFING) ? '' : original));

/** SHA-256 do texto selado, em hexadecimal (64 caracteres) */
export const hashDoTexto = (texto: string) => createHash('sha256').update(texto, 'utf8').digest('hex');
