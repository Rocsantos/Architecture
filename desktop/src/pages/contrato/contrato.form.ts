import type { ContratoPayload, ContratoResponse } from '../../services/contratos.service';
import type { ModeloContratoResumo } from '../../services/modelosContrato.service';
import type { ClienteSelecionado } from '../ordemServico/clienteSelecionado';

export const LIMITE_TITULO = 100;
export const LIMITE_OBSERVACAO = 255;

export interface ContratoForm {
    titulo: string;
    /** Valores dos selects: vazios até escolher */
    imovelId: string;
    /** Empresa contratante. Vazio: em nome da pessoa física do cliente (ADR 010) */
    pjId: string;
    modeloContratoId: string;
    /** Pais e filhos marcados no checklist (ADR 012), na ordem em que foram marcados: o primeiro define o modelo sugerido */
    tiposServicoIds: number[];
    observacao: string;
}

export const formInicial = (): ContratoForm => ({
    titulo: '',
    imovelId: '',
    pjId: '',
    modeloContratoId: '',
    tiposServicoIds: [],
    observacao: '',
});

export const formDoContrato = (contrato: ContratoResponse): ContratoForm => ({
    titulo: contrato.titulo,
    imovelId: String(contrato.imovelId),
    pjId: contrato.pjId ? String(contrato.pjId) : '',
    modeloContratoId: String(contrato.modeloContratoId),
    tiposServicoIds: contrato.tiposServico.map(t => t.tipoServicoId),
    observacao: contrato.observacao ?? '',
});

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
    if (!form.imovelId) {
        return cliente.imoveis.length
            ? 'Escolha o imóvel do contrato.'
            : 'O cliente não tem imóvel cadastrado. Use "+ Novo imóvel" para cadastrar.';
    }
    if (!form.pjId && !cliente.pessoaFisica) return 'O cliente não tem pessoa física: escolha a empresa contratante.';
    const empresa = cliente.empresas.find(e => String(e.id) === form.pjId);
    if (empresa?.representante === null) {
        return `A empresa ${empresa.razaoSocial} não tem representante legal. Cadastre-o na ficha do cliente para emitir o contrato em nome dela.`;
    }
    if (form.tiposServicoIds.length === 0) return 'Marque ao menos um tipo de serviço.';
    if (!form.modeloContratoId) return 'Escolha o modelo de contrato.';
    if (!form.titulo.trim()) return 'Informe o título do contrato.';
    return null;
}

export const paraPayload = (form: ContratoForm, cliente: ClienteSelecionado): ContratoPayload => ({
    titulo: form.titulo.trim(),
    clienteId: cliente.id,
    pjId: form.pjId ? Number(form.pjId) : null,
    imovelId: Number(form.imovelId),
    modeloContratoId: Number(form.modeloContratoId),
    tiposServicoIds: form.tiposServicoIds,
    observacao: form.observacao.trim() || null,
});
