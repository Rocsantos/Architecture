import { nomeDoCliente } from '../../../services/clientes.service';
import React from 'react';
import type { ISituacao, ITag } from '../../../services/catalogos.service';
import type { IOSTag, OrdemServicoResponse } from '../../../services/ordensServico.service';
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

export const nomeClienteOs = (os: OrdemServicoResponse) => nomeDoCliente(os.cliente);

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

/**
 * Variável CSS com a cor cadastrada no banco (#RRGGBB). A cor só pinta fundo, borda e marcador;
 * o texto usa a cor do tema e fica legível em qualquer cor. Cor fora do formato fica com a do CSS.
 */
export const estiloCor = (variavel: string, cor: string | null | undefined): React.CSSProperties | undefined =>
    cor && /^#[0-9a-f]{6}$/i.test(cor) ? ({ [variavel]: cor } as React.CSSProperties) : undefined;

export const TagBadge: React.FC<{ tag: ITag }> = ({ tag }) => (
    <span className="badge-tag" style={estiloCor('--tag-cor', tag.cor)}>{tag.nome}</span>
);

/** Tags da OS, ou nada se ela não tem tags */
export const TagsOs: React.FC<{ tags: IOSTag[] }> = ({ tags }) =>
    tags.length === 0 ? null : (
        <span className="lista-tags">
            {tags.map(vinculo => <TagBadge key={vinculo.tagId} tag={vinculo.tag} />)}
        </span>
    );
