import type { CampoModeloPayload, CodigoTipoCampo, ICampoBriefing, ModeloBriefingPayload, ModeloBriefingResponse } from '../../services/modelosBriefing.service';
import { TIPOS_COM_OPCOES, TIPOS_DO_CADASTRO } from '../../services/modelosBriefing.service';
import type { CampoDoFormulario } from '../briefing/briefing.respostas';

export const LIMITE_TITULO = 100;
export const LIMITE_DESCRICAO = 255;
export const LIMITE_ROTULO = 100;
export const LIMITE_CHAVE = 63;
export const LIMITE_AJUDA = 255;

/** Campo em edição no construtor. `uid` identifica o campo na tela, antes de existir no banco */
export interface CampoEditavel {
    uid: string;
    tipo: CodigoTipoCampo;
    rotulo: string;
    chave: string;
    /** Chave escrita à mão: deixa de acompanhar o rótulo */
    chaveManual: boolean;
    ajuda: string;
    obrigatorio: boolean;
    comQuantidade: boolean;
    /** Uma opção por linha */
    opcoesTexto: string;
    campos: CampoEditavel[];
}

export interface ModeloForm {
    titulo: string;
    descricao: string;
    tipoServicoId: string;
    campos: CampoEditavel[];
}

/** Ícone, rótulo sugerido e grupo da paleta de cada tipo de campo */
export const TIPOS_NA_PALETA: { tipo: CodigoTipoCampo; icone: string; sugestao: string; grupo: 'basico' | 'cadastro' | 'organizacao' }[] = [
    { tipo: 'TEXTO_CURTO', icone: '✏️', sugestao: 'Pergunta', grupo: 'basico' },
    { tipo: 'TEXTO_LONGO', icone: '📝', sugestao: 'Observações', grupo: 'basico' },
    { tipo: 'NUMERO', icone: '🔢', sugestao: 'Quantidade', grupo: 'basico' },
    { tipo: 'DATA', icone: '📅', sugestao: 'Data', grupo: 'basico' },
    { tipo: 'SIM_NAO', icone: '☑️', sugestao: 'Sim ou não?', grupo: 'basico' },
    { tipo: 'SELECAO', icone: '🔘', sugestao: 'Escolha', grupo: 'basico' },
    { tipo: 'CHECKLIST', icone: '✅', sugestao: 'Itens', grupo: 'basico' },
    { tipo: 'ENDERECO_IMOVEL', icone: '📍', sugestao: 'Endereço do imóvel', grupo: 'cadastro' },
    { tipo: 'TIPO_IMOVEL', icone: '🏠', sugestao: 'Tipo de imóvel', grupo: 'cadastro' },
    { tipo: 'AREA_TOTAL', icone: '📐', sugestao: 'Área total', grupo: 'cadastro' },
    { tipo: 'AREA_UTIL', icone: '📏', sugestao: 'Área útil', grupo: 'cadastro' },
    { tipo: 'TIPOS_SERVICO', icone: '🧩', sugestao: 'Serviços de interesse', grupo: 'cadastro' },
    { tipo: 'TITULO', icone: '🔖', sugestao: 'Nova seção', grupo: 'organizacao' },
    { tipo: 'GRUPO', icone: '🔁', sugestao: 'Casa', grupo: 'organizacao' },
];

export const iconeDoTipo = (tipo: CodigoTipoCampo) => TIPOS_NA_PALETA.find(t => t.tipo === tipo)?.icone ?? '•';

let sequencia = 0;
const novoUid = () => `campo-${Date.now().toString(36)}-${(sequencia++).toString(36)}`;

/** "Área do terreno" → "areaDoTerreno": sem acento, em camelCase, começando por letra */
export function chaveDoRotulo(rotulo: string): string {
    const palavras = rotulo
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, ' ')
        .trim()
        .split(' ')
        .filter(Boolean);
    const chave = palavras.map((p, i) => (i === 0 ? p.toLowerCase() : p[0].toUpperCase() + p.slice(1).toLowerCase())).join('');
    return (/^[a-z]/.test(chave) ? chave : `campo${chave}`).slice(0, LIMITE_CHAVE);
}

/** Todas as chaves do formulário, inclusive as de dentro dos grupos */
export const chavesDe = (campos: CampoEditavel[]): string[] => campos.flatMap(c => [c.chave, ...chavesDe(c.campos)]);

/** Chave a partir do rótulo, com um número no fim se já estiver em uso */
export function chaveLivre(rotulo: string, usadas: string[], propria = ''): string {
    const base = chaveDoRotulo(rotulo) || 'campo';
    let chave = base;
    for (let n = 2; usadas.includes(chave) && chave !== propria; n++) chave = `${base}${n}`;
    return chave;
}

export function campoNovo(tipo: CodigoTipoCampo, usadas: string[]): CampoEditavel {
    const sugestao = TIPOS_NA_PALETA.find(t => t.tipo === tipo)?.sugestao ?? 'Campo';
    return {
        uid: novoUid(),
        tipo,
        rotulo: sugestao,
        chave: chaveLivre(sugestao, usadas),
        chaveManual: false,
        ajuda: '',
        obrigatorio: false,
        comQuantidade: false,
        opcoesTexto: TIPOS_COM_OPCOES.includes(tipo) ? 'Opção 1\nOpção 2' : '',
        campos: [],
    };
}

export const formInicial = (): ModeloForm => ({ titulo: '', descricao: '', tipoServicoId: '', campos: [] });

const campoDoModelo = (campo: ICampoBriefing & { filhos?: ICampoBriefing[] }): CampoEditavel => ({
    uid: novoUid(),
    tipo: campo.tipoCampo.codigo,
    rotulo: campo.rotulo,
    chave: campo.chave,
    chaveManual: true,
    ajuda: campo.ajuda ?? '',
    obrigatorio: campo.obrigatorio,
    comQuantidade: campo.comQuantidade,
    opcoesTexto: (campo.opcoes ?? []).join('\n'),
    campos: (campo.filhos ?? []).map(campoDoModelo),
});

/** Formulário do modelo carregado. Com `copia`, vira um modelo novo com o título "Cópia de ..." */
export const formDoModelo = (modelo: ModeloBriefingResponse, copia = false): ModeloForm => ({
    titulo: copia ? `Cópia de ${modelo.titulo}`.slice(0, LIMITE_TITULO) : modelo.titulo,
    descricao: modelo.descricao ?? '',
    tipoServicoId: modelo.tipoServicoId ? String(modelo.tipoServicoId) : '',
    campos: modelo.campos.map(campoDoModelo),
});

export const opcoesDe = (campo: Pick<CampoEditavel, 'opcoesTexto'>) =>
    campo.opcoesTexto.split('\n').map(o => o.trim()).filter(Boolean);

/** Confere a estrutura como o backend, para avisar antes de gravar (ADR 016) */
export function validarModelo(form: ModeloForm): string | null {
    if (!form.titulo.trim()) return 'Informe o título do modelo.';
    if (form.campos.length === 0) return 'Adicione ao menos um campo ao formulário.';
    const chaves = chavesDe(form.campos);
    const repetida = chaves.find((c, i) => chaves.indexOf(c) !== i);
    if (repetida) return `A chave "${repetida}" se repete: cada campo precisa de uma chave própria.`;

    const conferir = (campos: CampoEditavel[], onde: string): string | null => {
        for (const campo of campos) {
            const nome = campo.rotulo.trim() || 'sem rótulo';
            if (!campo.rotulo.trim()) return `Um campo ${onde} está sem rótulo.`;
            if (!/^[a-z][a-zA-Z0-9_]*$/.test(campo.chave)) {
                return `A chave do campo "${nome}" deve começar com letra minúscula e ter só letras, números e _.`;
            }
            if (TIPOS_COM_OPCOES.includes(campo.tipo)) {
                const opcoes = opcoesDe(campo);
                if (!opcoes.length) return `O campo "${nome}" precisa de ao menos uma opção.`;
                if (new Set(opcoes).size !== opcoes.length) return `O campo "${nome}" tem opções repetidas.`;
            }
            if (campo.tipo === 'GRUPO') {
                if (!campo.campos.length) return `O grupo "${nome}" precisa de ao menos um campo dentro.`;
                const erro = conferir(campo.campos, `no grupo "${nome}"`);
                if (erro) return erro;
            }
        }
        for (const tipo of TIPOS_DO_CADASTRO) {
            if (campos.filter(c => c.tipo === tipo).length > 1) return `Use no máximo um campo desse tipo ${onde}: ${iconeDoTipo(tipo)}.`;
        }
        if (campos.some(c => c.tipo === 'ENDERECO_IMOVEL') && !campos.some(c => c.tipo === 'TIPO_IMOVEL')) {
            return `O endereço do imóvel ${onde} precisa de um campo "Tipo de imóvel" ao lado.`;
        }
        return null;
    };
    return conferir(form.campos, 'fora dos grupos');
}

const campoParaPayload = (campo: CampoEditavel): CampoModeloPayload => ({
    tipo: campo.tipo,
    rotulo: campo.rotulo.trim(),
    chave: campo.chave.trim(),
    ajuda: campo.ajuda.trim() || null,
    obrigatorio: campo.tipo !== 'TITULO' && campo.obrigatorio,
    comQuantidade: campo.tipo === 'CHECKLIST' && campo.comQuantidade,
    opcoes: TIPOS_COM_OPCOES.includes(campo.tipo) ? opcoesDe(campo) : null,
    ...(campo.tipo === 'GRUPO' && { campos: campo.campos.map(campoParaPayload) }),
});

export const paraPayload = (form: ModeloForm): ModeloBriefingPayload => ({
    titulo: form.titulo.trim(),
    descricao: form.descricao.trim() || null,
    tipoServicoId: form.tipoServicoId ? Number(form.tipoServicoId) : null,
    campos: form.campos.map(campoParaPayload),
});

/** Campos em edição no formato do formulário de preenchimento, para a pré-visualização */
export const paraPreVisualizacao = (campos: CampoEditavel[]): CampoDoFormulario[] =>
    campos.map(c => ({
        id: c.uid,
        tipo: c.tipo,
        rotulo: c.rotulo || '(sem rótulo)',
        ajuda: c.ajuda || null,
        obrigatorio: c.obrigatorio,
        comQuantidade: c.comQuantidade,
        opcoes: opcoesDe(c),
        filhos: paraPreVisualizacao(c.campos),
    }));
