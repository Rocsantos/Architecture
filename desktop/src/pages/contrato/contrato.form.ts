import type { ContratoPayload, ContratoResponse } from '../../services/contratos.service';
import type { ModeloContratoResumo } from '../../services/modelosContrato.service';
import type { ClienteSelecionado } from '../ordemServico/clienteSelecionado';

export const LIMITE_TITULO = 100;
export const LIMITE_OBSERVACAO = 255;

/** Imóvel marcado no contrato, com os pais e filhos marcados no checklist dele (ADRs 012 e 016) */
export interface ImovelDoForm {
    imovelId: number;
    /** Na ordem em que foram marcados: o primeiro define o modelo sugerido */
    tiposServicoIds: number[];
}

export interface ContratoForm {
    titulo: string;
    /** Na ordem em que foram marcados: o primeiro é o dos campos {{imovel.*}} */
    imoveis: ImovelDoForm[];
    /** Empresa contratante. Vazio: em nome da pessoa física do cliente (ADR 010) */
    pjId: string;
    modeloContratoId: string;
    /** Briefing de onde o contrato nasce (ADR 016) */
    briefingId: number | null;
    observacao: string;
}

export const formInicial = (): ContratoForm => ({
    titulo: '',
    imoveis: [],
    pjId: '',
    modeloContratoId: '',
    briefingId: null,
    observacao: '',
});

export const formDoContrato = (contrato: ContratoResponse): ContratoForm => ({
    titulo: contrato.titulo,
    imoveis: contrato.imoveis.map(i => ({ imovelId: i.imovelId, tiposServicoIds: i.tiposServico.map(t => t.tipoServicoId) })),
    pjId: contrato.pjId ? String(contrato.pjId) : '',
    modeloContratoId: String(contrato.modeloContratoId),
    briefingId: contrato.briefingId,
    observacao: contrato.observacao ?? '',
});

/** Tipos marcados em todos os imóveis, na ordem: o primeiro imóvel primeiro */
export const tiposMarcados = (form: Pick<ContratoForm, 'imoveis'>) => [...new Set(form.imoveis.flatMap(i => i.tiposServicoIds))];

/** Modelo padrão do primeiro tipo marcado que tem um. Sem padrão, o primeiro modelo de algum tipo marcado. */
export function sugerirModelo(tiposServicoIds: number[], modelos: ModeloContratoResumo[]): ModeloContratoResumo | null {
    for (const tipoId of tiposServicoIds) {
        const padrao = modelos.find(m => m.tipoServicoId === tipoId && m.padrao);
        if (padrao) return padrao;
    }
    return modelos.find(m => tiposServicoIds.includes(m.tipoServicoId)) ?? null;
}

export function validarContrato(form: ContratoForm, cliente: ClienteSelecionado | null): string | null {
    if (!cliente) return 'Escolha o cliente do contrato.';
    if (form.imoveis.length === 0) {
        return cliente.imoveis.length
            ? 'Marque ao menos um imóvel do contrato.'
            : 'O cliente não tem imóvel cadastrado. Use "+ Novo imóvel" para cadastrar.';
    }
    if (!form.pjId && !cliente.pessoaFisica) return 'O cliente não tem pessoa física: escolha a empresa contratante.';
    const empresa = cliente.empresas.find(e => String(e.id) === form.pjId);
    if (empresa?.representante === null) {
        return `A empresa ${empresa.razaoSocial} não tem representante legal. Cadastre-o na ficha do cliente para emitir o contrato em nome dela.`;
    }
    const semServico = form.imoveis.findIndex(i => i.tiposServicoIds.length === 0);
    if (semServico >= 0) return `Marque ao menos um tipo de serviço para o imóvel ${semServico + 1}.`;
    if (!form.modeloContratoId) return 'Escolha o modelo de contrato.';
    if (!form.titulo.trim()) return 'Informe o título do contrato.';
    return null;
}

export const paraPayload = (form: ContratoForm, cliente: ClienteSelecionado): ContratoPayload => ({
    titulo: form.titulo.trim(),
    clienteId: cliente.id,
    pjId: form.pjId ? Number(form.pjId) : null,
    imoveis: form.imoveis,
    modeloContratoId: Number(form.modeloContratoId),
    briefingId: form.briefingId,
    observacao: form.observacao.trim() || null,
});
