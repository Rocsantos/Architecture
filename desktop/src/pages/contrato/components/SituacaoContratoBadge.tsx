import React from 'react';
import type { CodigoSituacaoContrato, ISituacaoContrato } from '../../../services/contratos.service';

const CLASSE: Record<CodigoSituacaoContrato, string> = {
    RASCUNHO: 'is-rascunho',
    AGUARDANDO_ASSINATURA: 'is-aguardando',
    ASSINADO: 'is-assinado',
};

/** Próximo passo de cada situação, mostrado na tela do contrato */
export const PROXIMO_PASSO: Record<CodigoSituacaoContrato, string> = {
    RASCUNHO: 'Gere a primeira versão do texto a partir do modelo.',
    AGUARDANDO_ASSINATURA: 'Gere o PDF da última versão, colete a assinatura e envie o PDF assinado. Uma mudança no texto gera uma nova versão.',
    ASSINADO: 'Contrato assinado. Uma mudança agora entra por aditivo. O projeto nasce deste contrato.',
};

export const SituacaoContratoBadge: React.FC<{ situacao: ISituacaoContrato }> = ({ situacao }) => (
    <span className={`badge-contrato ${CLASSE[situacao.codigo] ?? ''}`}>{situacao.nome}</span>
);
