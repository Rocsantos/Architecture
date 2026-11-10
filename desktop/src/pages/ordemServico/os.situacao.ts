import type { ISituacao } from '../../services/catalogos.service';
import { categoriaDaOs, OrdemServicoResponse } from '../../services/ordensServico.service';

// Espelho da regra 7 em backend/src/projeto/ordemDeServico/ordemDeServico.service.ts.
// A tela só esconde opções: a regra final é do backend.

type OsDaRegra = Pick<OrdemServicoResponse, 'situacao' | 'situacaoId' | 'responsavelId' | 'revisorId'>;

/** Responsável, revisor ou quem tem Editar em OS muda a situação e o checklist */
export const participaDaOs = (os: OsDaRegra, usuarioId: string | undefined, podeEditarOs: boolean) =>
    podeEditarOs || (Boolean(usuarioId) && (os.responsavelId === usuarioId || os.revisorId === usuarioId));

/**
 * Situações para onde o usuário pode levar a OS:
 * - Concluída: só o revisor, e só a partir de Em revisão (ou entre situações concluídas);
 * - saindo de Concluída (reabrir): só o revisor.
 */
export function situacoesPermitidas(os: OsDaRegra, situacoes: ISituacao[], usuarioId: string | undefined): ISituacao[] {
    const revisor = Boolean(usuarioId) && os.revisorId === usuarioId;
    const atual = categoriaDaOs(os);
    return situacoes.filter(s => {
        if (s.id === os.situacaoId) return false;
        const para = s.categoria.codigo;
        if (para === 'CONCLUIDA') return revisor && (atual === 'EM_REVISAO' || atual === 'CONCLUIDA');
        if (atual === 'CONCLUIDA') return revisor;
        return true;
    });
}

/** Devolver de Em revisão para Em andamento exige ressalva escrita */
export const exigeRessalva = (os: OsDaRegra, destino: ISituacao | undefined) =>
    categoriaDaOs(os) === 'EM_REVISAO' && destino?.categoria.codigo === 'EM_ANDAMENTO';
