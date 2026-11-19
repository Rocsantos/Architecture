import type { OrdemServicoPayload, OrdemServicoResponse } from '../../services/ordensServico.service';
import { hojeInputDate, inputDateParaIso, paraInputDate } from '../../utils/formatters';

// Limites do schema Prisma (OrdemDeServico / Servico)
export const LIMITE_TITULO = 100;
export const LIMITE_DESCRICAO = 255;
export const LIMITE_OBSERVACAO = 255;

export interface ServicoFormItem {
    /** Chave estável para o React (itens novos ainda não têm `id`) */
    chave: string;
    /** ID do serviço já gravado; ausente em itens novos */
    id?: number;
    tipoServicoId: number | null;
    observacao: string;
}

export interface OsFormState {
    /** Projeto da OS. Nulo só em OS antiga, criada antes da Fase 4 */
    projetoId: number | null;
    /** Etapa da linha do tempo do projeto (ADR 013). Nula: OS fora do fluxograma */
    linhaDoTempoId: number | null;
    /** Só o ADMIN muda: a OS só conclui com algum documento (ADR 014) */
    exigeDocumento: boolean;
    clienteId: number | null;
    imovelId: number | null;
    titulo: string;
    descricao: string;
    situacaoId: number | null;
    responsavelId: string;
    revisorId: string;
    dataInicio: string;
    dataPrazo: string;
    dataRecebido: string;
    dataFinalizacao: string;
    servicos: ServicoFormItem[];
}

let sequencialChave = 0;
const novaChave = () => `servico-${++sequencialChave}`;

export const novoServicoItem = (): ServicoFormItem => ({ chave: novaChave(), tipoServicoId: null, observacao: '' });

export const osFormInicial = (responsavelId = '', projetoId: number | null = null, linhaDoTempoId: number | null = null): OsFormState => ({
    projetoId,
    linhaDoTempoId,
    exigeDocumento: false,
    clienteId: null,
    imovelId: null,
    titulo: '',
    descricao: '',
    situacaoId: null,
    responsavelId,
    revisorId: '',
    dataInicio: '',
    dataPrazo: '',
    dataRecebido: '',
    dataFinalizacao: '',
    servicos: [novoServicoItem()],
});

export function osParaForm(os: OrdemServicoResponse): OsFormState {
    return {
        projetoId: os.projetoId,
        linhaDoTempoId: os.linhaDoTempo?.id ?? null,
        exigeDocumento: os.exigeDocumento,
        clienteId: os.clienteId,
        imovelId: os.imovelId,
        titulo: os.titulo,
        descricao: os.descricao ?? '',
        situacaoId: os.situacaoId,
        responsavelId: os.responsavelId,
        revisorId: os.revisorId,
        dataInicio: paraInputDate(os.dataInicio),
        dataPrazo: paraInputDate(os.dataPrazo),
        dataRecebido: paraInputDate(os.dataRecebido),
        dataFinalizacao: paraInputDate(os.dataFinalizacao),
        servicos: os.servicos.map(s => ({
            chave: novaChave(),
            id: s.id,
            tipoServicoId: s.tipoServicoId,
            observacao: s.observacao ?? '',
        })),
    };
}

/**
 * Validações espelhando o DTO IOrdemDeServico e os limites do schema.
 * Retorna a primeira mensagem de erro, ou null se o formulário for válido.
 */
export function validarOsForm(f: OsFormState, modoEdicao: boolean): string | null {
    // OS nova nasce num projeto; só a OS antiga, sem projeto, tem o cliente escolhido à mão
    if (!f.projetoId && !modoEdicao) return 'A Ordem de Serviço precisa de um projeto. Crie a OS pela tela do projeto.';
    if (!f.projetoId && !f.clienteId) return 'Selecione o cliente da Ordem de Serviço.';
    if (!f.titulo.trim()) return 'Informe o título da Ordem de Serviço.';
    if (f.titulo.trim().length > LIMITE_TITULO) return `O título deve ter no máximo ${LIMITE_TITULO} caracteres.`;
    if (f.descricao.trim().length > LIMITE_DESCRICAO) return `A descrição deve ter no máximo ${LIMITE_DESCRICAO} caracteres.`;
    if (!f.responsavelId) return 'Selecione o usuário responsável.';
    if (!f.revisorId) return 'Selecione o usuário revisor.';

    if (!f.dataPrazo) return 'Informe o prazo de entrega.';
    // Na edição o prazo pode já ter passado (OS atrasada); só bloqueia no cadastro
    if (!modoEdicao && f.dataPrazo < hojeInputDate()) return 'O prazo de entrega não pode ser anterior a hoje.';
    if (f.dataInicio && f.dataInicio > f.dataPrazo) return 'A data de início não pode ser depois do prazo.';
    if (f.dataFinalizacao && f.dataRecebido && f.dataFinalizacao < f.dataRecebido) {
        return 'A data de finalização não pode ser anterior à data de recebimento.';
    }

    if (f.servicos.length === 0) return 'Adicione ao menos um serviço à Ordem de Serviço.';
    if (f.servicos.some(s => !s.tipoServicoId)) return 'Selecione o tipo de serviço em todas as linhas de serviço.';
    const tipos = f.servicos.map(s => s.tipoServicoId);
    if (new Set(tipos).size !== tipos.length) return 'O mesmo tipo de serviço foi adicionado mais de uma vez.';
    if (f.servicos.some(s => s.observacao.trim().length > LIMITE_OBSERVACAO)) {
        return `As observações dos serviços devem ter no máximo ${LIMITE_OBSERVACAO} caracteres.`;
    }

    return null;
}

/**
 * Monta o payload do backend. Deve ser chamado apenas com o formulário já validado.
 * Na OS de projeto, cliente e imóvel vêm do contrato. A situação só vai no cadastro:
 * depois, ela muda pela ficha da OS, que aplica a regra do revisor.
 */
export function formParaPayload(f: OsFormState, modoEdicao: boolean): OrdemServicoPayload {
    return {
        ...(f.projetoId
            ? { projetoId: f.projetoId, linhaDoTempoId: f.linhaDoTempoId }
            : { clienteId: f.clienteId as number, imovelId: f.imovelId }),
        ...(!modoEdicao && { situacaoId: f.situacaoId }),
        // O backend só confere o ADMIN quando o valor muda
        exigeDocumento: f.exigeDocumento,
        responsavelId: f.responsavelId,
        revisorId: f.revisorId,
        titulo: f.titulo.trim(),
        descricao: f.descricao.trim() || null,
        dataInicio: inputDateParaIso(f.dataInicio),
        dataPrazo: inputDateParaIso(f.dataPrazo) as string,
        dataRecebido: inputDateParaIso(f.dataRecebido),
        dataFinalizacao: inputDateParaIso(f.dataFinalizacao),
        servicos: f.servicos.map(s => ({
            ...(s.id && { id: s.id }),
            tipoServicoId: s.tipoServicoId as number,
            observacao: s.observacao.trim() || null,
        })),
    };
}
