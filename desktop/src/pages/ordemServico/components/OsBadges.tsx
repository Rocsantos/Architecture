import React from 'react';
import type { ISituacao } from '../../../services/catalogos.service';
import type { OrdemServicoResponse } from '../../../services/ordensServico.service';
import { diasEntre, formatarDataCalendario, hojeInputDate, paraInputDate } from '../../../utils/formatters';

export type TipoStatusPrazo = 'finalizada' | 'atrasada' | 'proxima' | 'no-prazo';

/** Dias de antecedência para destacar uma OS como "vencendo" */
const DIAS_ALERTA_PRAZO = 3;

export function statusPrazo(os: Pick<OrdemServicoResponse, 'dataPrazo' | 'dataFinalizacao'>): { tipo: TipoStatusPrazo; rotulo: string } {
    if (os.dataFinalizacao) {
        return { tipo: 'finalizada', rotulo: `Finalizada em ${formatarDataCalendario(os.dataFinalizacao)}` };
    }
    const dias = diasEntre(hojeInputDate(), paraInputDate(os.dataPrazo));
    if (dias < 0) return { tipo: 'atrasada', rotulo: `Atrasada há ${-dias} dia${dias === -1 ? '' : 's'}` };
    if (dias === 0) return { tipo: 'proxima', rotulo: 'Vence hoje' };
    if (dias <= DIAS_ALERTA_PRAZO) return { tipo: 'proxima', rotulo: `Vence em ${dias} dia${dias === 1 ? '' : 's'}` };
    return { tipo: 'no-prazo', rotulo: `Faltam ${dias} dias` };
}

export const nomeClienteOs = (os: OrdemServicoResponse) => os.cliente.pj?.razaoSocial || os.cliente.pf.nome;

export const SituacaoBadge: React.FC<{ situacao: ISituacao | null }> = ({ situacao }) => {
    if (!situacao) return <span className="badge-situacao is-vazia">Sem situação</span>;
    // Cor cadastrada (#RRGGBB) com 12% de opacidade no fundo
    const cor = /^#[0-9a-f]{6}$/i.test(situacao.cor) ? situacao.cor : '#64748b';
    return (
        <span className="badge-situacao" style={{ color: cor, background: `${cor}1f`, borderColor: `${cor}55` }}>
            {situacao.nome}
        </span>
    );
};

export const PrazoBadge: React.FC<{ os: Pick<OrdemServicoResponse, 'dataPrazo' | 'dataFinalizacao'> }> = ({ os }) => {
    const { tipo, rotulo } = statusPrazo(os);
    return <span className={`badge-prazo is-${tipo}`}>{rotulo}</span>;
};
