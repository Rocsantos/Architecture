import type { OrdemDoProjetoPayload, ProjetoPayload, SugestaoProjeto } from '../../services/projetos.service';
import { hojeInputDate, inputDateParaIso } from '../../utils/formatters';

export const LIMITE_TITULO = 100;
export const LIMITE_OBSERVACAO = 255;

/** OS sugerida, editável antes de confirmar. Nada é gravado sem confirmação (regra 3). */
export interface OrdemForm {
    /** Chave estável para o React */
    chave: string;
    incluir: boolean;
    titulo: string;
    tipoServicoId: number | null;
    /** Tipo do contrato de onde a sugestão veio, só para exibir */
    origem: string | null;
    responsavelId: string;
    revisorId: string;
    situacaoId: number | null;
    dataInicio: string;
    dataPrazo: string;
}

export interface ProjetoForm {
    titulo: string;
    observacao: string;
    ordens: OrdemForm[];
}

let sequencial = 0;
const novaChave = () => `ordem-${++sequencial}`;

export const novaOrdem = (responsavelId = ''): OrdemForm => ({
    chave: novaChave(),
    incluir: true,
    titulo: '',
    tipoServicoId: null,
    origem: null,
    responsavelId,
    revisorId: '',
    situacaoId: null,
    dataInicio: '',
    dataPrazo: '',
});

/** Uma OS por sugestão, com o usuário logado como responsável. As datas ficam para o usuário (regra 5). */
export const formDaSugestao = (sugestao: SugestaoProjeto, usuarioId = ''): ProjetoForm => ({
    titulo: sugestao.titulo,
    observacao: '',
    ordens: sugestao.ordens.map(o => ({
        ...novaOrdem(usuarioId),
        titulo: o.titulo,
        tipoServicoId: o.tipoServicoId,
        origem: o.tipoPai?.titulo ?? null,
    })),
});

export function validarProjeto(form: ProjetoForm, criando: boolean): string | null {
    if (!form.titulo.trim()) return 'Informe o título do projeto.';
    if (!criando) return null;
    const incluidas = form.ordens.filter(o => o.incluir);
    for (const [indice, o] of incluidas.entries()) {
        const nome = o.titulo.trim() || `OS ${indice + 1}`;
        if (!o.titulo.trim()) return `Informe o título da OS ${indice + 1}.`;
        if (!o.tipoServicoId) return `Escolha o tipo de serviço de "${nome}".`;
        if (!o.responsavelId) return `Escolha o responsável de "${nome}".`;
        if (!o.revisorId) return `Escolha o revisor de "${nome}".`;
        if (!o.dataPrazo) return `Informe o prazo de "${nome}".`;
        if (o.dataPrazo < hojeInputDate()) return `O prazo de "${nome}" não pode ser anterior a hoje.`;
        if (o.dataInicio && o.dataInicio > o.dataPrazo) return `O início de "${nome}" não pode ser depois do prazo.`;
    }
    return null;
}

const paraOrdem = (o: OrdemForm): OrdemDoProjetoPayload => ({
    titulo: o.titulo.trim(),
    descricao: o.origem ? `Sugerida a partir de ${o.origem}` : null,
    responsavelId: o.responsavelId,
    revisorId: o.revisorId,
    situacaoId: o.situacaoId,
    dataInicio: inputDateParaIso(o.dataInicio),
    dataPrazo: inputDateParaIso(o.dataPrazo) as string,
    servicos: [{ tipoServicoId: o.tipoServicoId as number }],
});

export const paraPayload = (form: ProjetoForm, contratoId: number): ProjetoPayload => ({
    contratoId,
    titulo: form.titulo.trim(),
    observacao: form.observacao.trim() || null,
    ordens: form.ordens.filter(o => o.incluir).map(paraOrdem),
});
