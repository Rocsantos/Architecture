import type { EnderecoBriefing, ItemChecklist, RespostaBriefing, RespostaPayload, ValorResposta } from '../../services/briefings.service';
import type { CodigoTipoCampo, ICampoBriefing } from '../../services/modelosBriefing.service';

/**
 * Campo como o formulário de preenchimento mostra (ADR 016). O id é o do campo do briefing ou,
 * na pré-visualização do modelo, o identificador local do campo em edição.
 */
export interface CampoDoFormulario {
    id: number | string;
    tipo: CodigoTipoCampo;
    rotulo: string;
    ajuda: string | null;
    obrigatorio: boolean;
    comQuantidade: boolean;
    opcoes: string[];
    filhos: CampoDoFormulario[];
}

/** Respostas da tela, por "campo:repetição". No grupo, o valor na repetição 0 é a quantidade de itens */
export type RespostasNaTela = Record<string, ValorResposta>;

export const chaveDaResposta = (campoId: number | string, instancia: number) => `${campoId}:${instancia}`;

export const ENDERECO_VAZIO: EnderecoBriefing = { cep: '', estado: '', cidade: '', bairro: '', logradouro: '', numero: '', complemento: null };

/** Campos do briefing (cópia do modelo) no formato do formulário */
export const camposDoBriefing = (campos: (ICampoBriefing & { filhos?: ICampoBriefing[] })[]): CampoDoFormulario[] =>
    campos.map(c => ({
        id: c.id,
        tipo: c.tipoCampo.codigo,
        rotulo: c.rotulo,
        ajuda: c.ajuda,
        obrigatorio: c.obrigatorio,
        comQuantidade: c.comQuantidade,
        opcoes: c.opcoes ?? [],
        filhos: camposDoBriefing(c.filhos ?? []),
    }));

export const respostasNaTela = (respostas: RespostaBriefing[]): RespostasNaTela =>
    Object.fromEntries(respostas.map(r => [chaveDaResposta(r.campoId, r.instancia), r.valor]));

/** Quantos itens o grupo tem na tela */
export const repeticoesDe = (grupo: Pick<CampoDoFormulario, 'id'>, respostas: RespostasNaTela) => {
    const valor = respostas[chaveDaResposta(grupo.id, 0)];
    return typeof valor === 'number' ? valor : 0;
};

export const adicionarRepeticao = (grupo: CampoDoFormulario, respostas: RespostasNaTela): RespostasNaTela =>
    ({ ...respostas, [chaveDaResposta(grupo.id, 0)]: repeticoesDe(grupo, respostas) + 1 });

/** Tira o item do grupo e sobe as respostas dos itens de baixo (o "Casa 3" vira "Casa 2") */
export function removerRepeticao(grupo: CampoDoFormulario, instancia: number, respostas: RespostasNaTela): RespostasNaTela {
    const total = repeticoesDe(grupo, respostas);
    const novas = { ...respostas, [chaveDaResposta(grupo.id, 0)]: total - 1 };
    for (const filho of grupo.filhos) {
        for (let i = instancia; i < total; i++) novas[chaveDaResposta(filho.id, i)] = respostas[chaveDaResposta(filho.id, i + 1)] ?? null;
        delete novas[chaveDaResposta(filho.id, total)];
    }
    return novas;
}

/** Resposta sem conteúdo: não é enviada (o backend apaga a que existia) */
export function vazia(valor: ValorResposta | undefined): boolean {
    if (valor === null || valor === undefined || valor === '') return true;
    if (Array.isArray(valor)) return valor.length === 0;
    if (typeof valor === 'object') return !Object.values(valor).some(v => typeof v === 'string' && v.trim());
    return false;
}

/** Todas as respostas preenchidas da tela, no formato do PUT /briefing/:id/respostas */
export function paraPayload(campos: CampoDoFormulario[], respostas: RespostasNaTela): RespostaPayload[] {
    const lista: RespostaPayload[] = [];
    const incluir = (campo: CampoDoFormulario, instancia: number) => {
        const valor = respostas[chaveDaResposta(campo.id, instancia)];
        if (!vazia(valor) && typeof campo.id === 'number') lista.push({ campoId: campo.id, instancia, valor: valor as ValorResposta });
    };
    for (const campo of campos) {
        if (campo.tipo === 'TITULO') continue;
        incluir(campo, 0);
        if (campo.tipo !== 'GRUPO') continue;
        for (let instancia = 1; instancia <= repeticoesDe(campo, respostas); instancia++) {
            campo.filhos.filter(f => f.tipo !== 'TITULO').forEach(filho => incluir(filho, instancia));
        }
    }
    return lista;
}

/** Itens marcados do checklist, sem os que deixaram de ser opção */
export const itensDoChecklist = (valor: ValorResposta | undefined): ItemChecklist[] => (Array.isArray(valor) ? (valor as ItemChecklist[]) : []);
