import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { enderecoEmTexto, listarEmTexto, PREFIXO_BRIEFING } from '../contrato/mesclagem.js';
import { CodigoTipoCampo, TIPO_CAMPO } from './campos.js';

/** Campo do briefing como vem do banco, com o código do tipo */
export interface CampoDoBriefing {
    id: number;
    paiId: number | null;
    rotulo: string;
    chave: string;
    obrigatorio: boolean;
    comQuantidade: boolean;
    opcoes: Prisma.JsonValue;
    ordem: number;
    tipoCampo: { codigo: string };
}

export interface RespostaDoBriefing {
    id?: number;
    campoId: number;
    instancia: number;
    valor: Prisma.JsonValue;
    imovelId?: number | null;
}

/** Valor do endereço do imóvel (ENDERECO_IMOVEL) */
export interface EnderecoDoBriefing {
    cep: string;
    estado: string;
    cidade: string;
    bairro: string;
    logradouro: string;
    numero: string;
    complemento: string | null;
}

/** Item marcado no checklist */
export interface ItemDoChecklist {
    opcao: string;
    quantidade?: number;
}

/** Nomes do catálogo usados para mostrar tipo de imóvel e tipos de serviço */
export interface NomesDoCatalogo {
    tiposImovel: Map<number, string>;
    tiposServico: Map<number, string>;
}

const LIMITE_TEXTO_CURTO = 255;
const LIMITE_TEXTO_LONGO = 5000;
const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

const codigo = (campo: CampoDoBriefing) => campo.tipoCampo.codigo as CodigoTipoCampo;
export const opcoesDe = (campo: Pick<CampoDoBriefing, 'opcoes'>): string[] =>
    Array.isArray(campo.opcoes) ? campo.opcoes.filter((o): o is string => typeof o === 'string') : [];

const vazio = (valor: unknown) => valor === null || valor === undefined || valor === '';

function erro(campo: CampoDoBriefing, mensagem: string): never {
    throw new BadRequestException(`Campo "${campo.rotulo}": ${mensagem}`);
}

function texto(campo: CampoDoBriefing, valor: unknown, limite: number) {
    if (typeof valor !== 'string') erro(campo, 'informe um texto.');
    const limpo = valor.trim();
    if (limpo.length > limite) erro(campo, `use até ${limite} caracteres.`);
    return limpo || null;
}

function numero(campo: CampoDoBriefing, valor: unknown, { inteiro = false, minimo = Number.NEGATIVE_INFINITY } = {}) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) erro(campo, 'informe um número.');
    if (inteiro && !Number.isInteger(valor)) erro(campo, 'informe um número inteiro.');
    if (valor < minimo) erro(campo, `informe um número a partir de ${minimo}.`);
    return valor;
}

function endereco(campo: CampoDoBriefing, valor: unknown): EnderecoDoBriefing | null {
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) erro(campo, 'informe o endereço.');
    const v = valor as Record<string, unknown>;
    const parte = (nome: string, limite: number) => {
        const p = v[nome];
        if (vazio(p)) return '';
        if (typeof p !== 'string') erro(campo, `o ${nome} deve ser um texto.`);
        if (p.trim().length > limite) erro(campo, `o ${nome} pode ter até ${limite} caracteres.`);
        return p.trim();
    };
    const resultado: EnderecoDoBriefing = {
        cep: parte('cep', 9).replace(/\D/g, ''),
        estado: parte('estado', 2).toUpperCase(),
        cidade: parte('cidade', 255),
        bairro: parte('bairro', 255),
        logradouro: parte('logradouro', 255),
        numero: parte('numero', 10),
        complemento: parte('complemento', 255) || null,
    };
    if (resultado.cep && resultado.cep.length !== 8) erro(campo, 'o CEP tem 8 dígitos.');
    const preenchido = Object.values(resultado).some(Boolean);
    return preenchido ? resultado : null;
}

/** Endereço com tudo o que o cadastro de imóvel exige (o complemento é opcional) */
export const enderecoCompleto = (e: EnderecoDoBriefing) =>
    e.cep.length === 8 && e.estado.length === 2 && Boolean(e.cidade && e.bairro && e.logradouro && e.numero);

/**
 * Confere o valor pelo tipo do campo e devolve o que vai para o banco, ou null se a resposta está vazia
 * (resposta vazia não é gravada). Tipo de imóvel e tipos de serviço são conferidos no catálogo pela service.
 */
export function normalizarValor(campo: CampoDoBriefing, valor: unknown): Prisma.InputJsonValue | null {
    const tipo = codigo(campo);
    if (tipo === TIPO_CAMPO.TITULO) erro(campo, 'título de seção não tem resposta.');
    if (vazio(valor)) return null;

    switch (tipo) {
        case TIPO_CAMPO.TEXTO_CURTO:
            return texto(campo, valor, LIMITE_TEXTO_CURTO);
        case TIPO_CAMPO.TEXTO_LONGO:
            return texto(campo, valor, LIMITE_TEXTO_LONGO);
        case TIPO_CAMPO.NUMERO:
            return numero(campo, valor);
        case TIPO_CAMPO.AREA_TOTAL:
        case TIPO_CAMPO.AREA_UTIL:
            return numero(campo, valor, { minimo: 0 });
        case TIPO_CAMPO.GRUPO: {
            const quantidade = numero(campo, valor, { inteiro: true, minimo: 0 });
            return quantidade || null;
        }
        case TIPO_CAMPO.TIPO_IMOVEL:
            return numero(campo, valor, { inteiro: true, minimo: 1 });
        case TIPO_CAMPO.DATA: {
            if (typeof valor !== 'string' || !DATA_ISO.test(valor) || Number.isNaN(Date.parse(valor))) erro(campo, 'informe a data como AAAA-MM-DD.');
            return valor;
        }
        case TIPO_CAMPO.SIM_NAO:
            if (typeof valor !== 'boolean') erro(campo, 'responda sim ou não.');
            return valor;
        case TIPO_CAMPO.SELECAO: {
            const escolhida = texto(campo, valor, LIMITE_TEXTO_CURTO);
            if (escolhida && !opcoesDe(campo).includes(escolhida)) erro(campo, `"${escolhida}" não é uma das opções.`);
            return escolhida;
        }
        case TIPO_CAMPO.CHECKLIST: {
            if (!Array.isArray(valor)) erro(campo, 'envie a lista de opções marcadas.');
            const opcoes = opcoesDe(campo);
            const itens: ItemDoChecklist[] = valor.map(item => {
                const { opcao, quantidade } = (item ?? {}) as Record<string, unknown>;
                if (typeof opcao !== 'string' || !opcoes.includes(opcao)) erro(campo, `"${String(opcao)}" não é uma das opções.`);
                if (!campo.comQuantidade) return { opcao };
                return { opcao, quantidade: numero(campo, quantidade ?? 1, { inteiro: true, minimo: 1 }) };
            });
            if (new Set(itens.map(i => i.opcao)).size !== itens.length) erro(campo, 'cada opção é marcada uma vez.');
            // Na ordem das opções do campo
            itens.sort((a, b) => opcoes.indexOf(a.opcao) - opcoes.indexOf(b.opcao));
            return itens.length ? (itens as unknown as Prisma.InputJsonValue) : null;
        }
        case TIPO_CAMPO.ENDERECO_IMOVEL:
            return endereco(campo, valor) as unknown as Prisma.InputJsonValue | null;
        case TIPO_CAMPO.TIPOS_SERVICO: {
            if (!Array.isArray(valor) || valor.some(id => typeof id !== 'number' || !Number.isInteger(id))) {
                erro(campo, 'envie a lista de IDs dos tipos de serviço.');
            }
            const ids = [...new Set(valor as number[])];
            return ids.length ? ids : null;
        }
        default:
            return erro(campo, 'tipo de campo desconhecido.');
    }
}

/** Quantas vezes o grupo foi preenchido (resposta do próprio grupo, na instância 0) */
export function repeticoesDoGrupo(grupo: CampoDoBriefing, respostas: RespostaDoBriefing[]): number {
    const valor = respostas.find(r => r.campoId === grupo.id && r.instancia === 0)?.valor;
    return typeof valor === 'number' ? valor : 0;
}

/** Rótulo de cada repetição do grupo: "Casa 1", "Casa 2" */
export const rotuloDaRepeticao = (grupo: Pick<CampoDoBriefing, 'rotulo'>, instancia: number) => `${grupo.rotulo} ${instancia}`;

/** Campos obrigatórios sem resposta, com o lugar de cada um: "Casa 2 › Endereço" */
export function pendencias(campos: CampoDoBriefing[], respostas: RespostaDoBriefing[]): string[] {
    const respondido = new Set(respostas.map(r => `${r.campoId}:${r.instancia}`));
    const faltam: string[] = [];
    for (const campo of campos.filter(c => c.paiId === null).sort((a, b) => a.ordem - b.ordem)) {
        if (codigo(campo) !== TIPO_CAMPO.GRUPO) {
            if (campo.obrigatorio && !respondido.has(`${campo.id}:0`)) faltam.push(campo.rotulo);
            continue;
        }
        const repeticoes = repeticoesDoGrupo(campo, respostas);
        if (campo.obrigatorio && repeticoes === 0) faltam.push(`${campo.rotulo} (adicione ao menos um)`);
        const filhos = campos.filter(c => c.paiId === campo.id).sort((a, b) => a.ordem - b.ordem);
        for (let instancia = 1; instancia <= repeticoes; instancia++) {
            for (const filho of filhos) {
                if (filho.obrigatorio && !respondido.has(`${filho.id}:${instancia}`)) {
                    faltam.push(`${rotuloDaRepeticao(campo, instancia)} › ${filho.rotulo}`);
                }
            }
        }
    }
    return faltam;
}

const dataBr = (iso: string) => iso.split('-').reverse().join('/');
const numeroBr = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

/** Resposta em texto, para o relatório e para os campos de mesclagem */
export function formatarValor(campo: CampoDoBriefing, valor: Prisma.JsonValue, nomes: NomesDoCatalogo): string {
    if (valor === null || valor === undefined) return '';
    switch (codigo(campo)) {
        case TIPO_CAMPO.NUMERO:
        case TIPO_CAMPO.GRUPO:
            return numeroBr(valor as number);
        case TIPO_CAMPO.AREA_TOTAL:
        case TIPO_CAMPO.AREA_UTIL:
            return `${numeroBr(valor as number)} m²`;
        case TIPO_CAMPO.DATA:
            return dataBr(valor as string);
        case TIPO_CAMPO.SIM_NAO:
            return valor ? 'Sim' : 'Não';
        case TIPO_CAMPO.CHECKLIST:
            return listarEmTexto((valor as unknown as ItemDoChecklist[])
                .map(i => (i.quantidade !== undefined ? `${i.opcao} (${i.quantidade})` : i.opcao)));
        case TIPO_CAMPO.ENDERECO_IMOVEL: {
            const e = valor as unknown as EnderecoDoBriefing;
            return enderecoCompleto(e)
                ? enderecoEmTexto(e)
                : [e.logradouro, e.numero, e.complemento, e.bairro, e.cidade, e.estado, e.cep].filter(Boolean).join(', ');
        }
        case TIPO_CAMPO.TIPO_IMOVEL:
            return nomes.tiposImovel.get(valor as number) ?? `Tipo ${String(valor)}`;
        case TIPO_CAMPO.TIPOS_SERVICO:
            return listarEmTexto((valor as number[]).map(id => nomes.tiposServico.get(id) ?? `Tipo ${id}`));
        default:
            return String(valor);
    }
}

/** Item do relatório: um campo e a resposta. `titulo`: título de seção, sem resposta */
export interface ItemDoRelatorio {
    rotulo: string;
    valor: string;
    titulo?: boolean;
}

/** Bloco do relatório: o formulário fora dos grupos ou uma repetição de grupo ("Casa 1") */
export interface BlocoDoRelatorio {
    titulo: string | null;
    itens: ItemDoRelatorio[];
}

/** Respostas na ordem do formulário, com cada repetição de grupo num bloco próprio */
export function relatorioDoBriefing(campos: CampoDoBriefing[], respostas: RespostaDoBriefing[], nomes: NomesDoCatalogo): BlocoDoRelatorio[] {
    const valor = (campo: CampoDoBriefing, instancia: number) => {
        const resposta = respostas.find(r => r.campoId === campo.id && r.instancia === instancia);
        return resposta ? formatarValor(campo, resposta.valor, nomes) : '';
    };
    const blocos: BlocoDoRelatorio[] = [{ titulo: null, itens: [] }];
    for (const campo of campos.filter(c => c.paiId === null).sort((a, b) => a.ordem - b.ordem)) {
        const tipo = codigo(campo);
        if (tipo === TIPO_CAMPO.TITULO) {
            blocos.push({ titulo: campo.rotulo, itens: [] });
            continue;
        }
        if (tipo !== TIPO_CAMPO.GRUPO) {
            blocos[blocos.length - 1].itens.push({ rotulo: campo.rotulo, valor: valor(campo, 0) });
            continue;
        }
        const filhos = campos.filter(c => c.paiId === campo.id).sort((a, b) => a.ordem - b.ordem);
        const repeticoes = repeticoesDoGrupo(campo, respostas);
        for (let instancia = 1; instancia <= repeticoes; instancia++) {
            blocos.push({
                titulo: rotuloDaRepeticao(campo, instancia),
                itens: filhos.map(filho => (codigo(filho) === TIPO_CAMPO.TITULO
                    ? { rotulo: filho.rotulo, valor: '', titulo: true }
                    : { rotulo: filho.rotulo, valor: valor(filho, instancia) })),
            });
        }
        // Depois do grupo, o formulário continua num bloco sem título
        blocos.push({ titulo: null, itens: [] });
    }
    return blocos.filter(b => b.titulo !== null || b.itens.length > 0);
}

/**
 * Campos {{briefing.chave}} para o contrato (ADR 016). O campo dentro de grupo traz a resposta
 * de cada repetição: "Casa 1: 3; Casa 2: 2".
 */
export function valoresDeMesclagem(campos: CampoDoBriefing[], respostas: RespostaDoBriefing[], nomes: NomesDoCatalogo): Record<string, string> {
    const valores: Record<string, string> = {};
    for (const campo of campos) {
        if (codigo(campo) === TIPO_CAMPO.TITULO) continue;
        const grupo = campo.paiId !== null ? campos.find(c => c.id === campo.paiId) : undefined;
        if (!grupo) {
            const resposta = respostas.find(r => r.campoId === campo.id && r.instancia === 0);
            valores[`${PREFIXO_BRIEFING}${campo.chave}`] = resposta ? formatarValor(campo, resposta.valor, nomes) : '';
            continue;
        }
        const partes: string[] = [];
        for (let instancia = 1; instancia <= repeticoesDoGrupo(grupo, respostas); instancia++) {
            const resposta = respostas.find(r => r.campoId === campo.id && r.instancia === instancia);
            if (resposta) partes.push(`${rotuloDaRepeticao(grupo, instancia)}: ${formatarValor(campo, resposta.valor, nomes)}`);
        }
        valores[`${PREFIXO_BRIEFING}${campo.chave}`] = partes.join('; ');
    }
    return valores;
}

/** Imóvel descrito no briefing: um endereço fora dos grupos ou um por repetição de grupo */
export interface ImovelDoBriefing {
    /** Resposta do endereço, onde fica o imóvel criado ou vinculado */
    respostaId: number;
    rotulo: string;
    endereco: EnderecoDoBriefing;
    tipoImovelId: number | null;
    areaTotal: number | null;
    areaUtil: number | null;
    /** Do mesmo nível do endereço; sem eles, os de fora dos grupos */
    tipoServicoIds: number[];
    imovelId: number | null;
}

/** Os imóveis do briefing, na ordem do formulário, com tipo, áreas e tipos de serviço de cada um */
export function imoveisDoBriefing(campos: CampoDoBriefing[], respostas: RespostaDoBriefing[]): ImovelDoBriefing[] {
    const resposta = (tipo: CodigoTipoCampo, paiId: number | null, instancia: number) => {
        const campo = campos.find(c => c.paiId === paiId && codigo(c) === tipo);
        return campo ? respostas.find(r => r.campoId === campo.id && r.instancia === instancia) : undefined;
    };
    const tiposForaDosGrupos = (resposta(TIPO_CAMPO.TIPOS_SERVICO, null, 0)?.valor as number[] | undefined) ?? [];

    const imovel = (paiId: number | null, instancia: number, rotulo: string): ImovelDoBriefing | null => {
        const enderecoResposta = resposta(TIPO_CAMPO.ENDERECO_IMOVEL, paiId, instancia);
        if (!enderecoResposta?.id) return null;
        const tipos = resposta(TIPO_CAMPO.TIPOS_SERVICO, paiId, instancia)?.valor as number[] | undefined;
        return {
            respostaId: enderecoResposta.id,
            rotulo,
            endereco: enderecoResposta.valor as unknown as EnderecoDoBriefing,
            tipoImovelId: (resposta(TIPO_CAMPO.TIPO_IMOVEL, paiId, instancia)?.valor as number | undefined) ?? null,
            areaTotal: (resposta(TIPO_CAMPO.AREA_TOTAL, paiId, instancia)?.valor as number | undefined) ?? null,
            areaUtil: (resposta(TIPO_CAMPO.AREA_UTIL, paiId, instancia)?.valor as number | undefined) ?? null,
            tipoServicoIds: tipos?.length ? tipos : tiposForaDosGrupos,
            imovelId: enderecoResposta.imovelId ?? null,
        };
    };

    const imoveis: ImovelDoBriefing[] = [];
    for (const campo of campos.filter(c => c.paiId === null).sort((a, b) => a.ordem - b.ordem)) {
        if (codigo(campo) === TIPO_CAMPO.ENDERECO_IMOVEL) {
            const unico = imovel(null, 0, campo.rotulo);
            if (unico) imoveis.push(unico);
        }
        if (codigo(campo) === TIPO_CAMPO.GRUPO) {
            for (let instancia = 1; instancia <= repeticoesDoGrupo(campo, respostas); instancia++) {
                const doGrupo = imovel(campo.id, instancia, rotuloDaRepeticao(campo, instancia));
                if (doGrupo) imoveis.push(doGrupo);
            }
        }
    }
    return imoveis;
}
