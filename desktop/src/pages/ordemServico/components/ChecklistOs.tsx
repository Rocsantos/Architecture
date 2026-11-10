import React, { useState } from 'react';
import { ILinhaDoTempo, osMarcarEtapa } from '../../../services/ordensServico.service';
import { formatarDataBR } from '../../../utils/formatters';

interface ChecklistOsProps {
    osId: number;
    itens: ILinhaDoTempo[];
    /** Responsável, revisor ou quem tem Editar em OS */
    podeMarcar: boolean;
    onAlterado: () => void;
    onErro: (mensagem: string) => void;
}

/** Checklist da OS: as etapas dos tipos de serviço, na ordem cadastrada (regra 4) */
export const ChecklistOs: React.FC<ChecklistOsProps> = ({ osId, itens, podeMarcar, onAlterado, onErro }) => {
    const [salvandoId, setSalvandoId] = useState<number | null>(null);
    const concluidos = itens.filter(i => i.dataConclusao).length;

    const alternar = async (item: ILinhaDoTempo) => {
        setSalvandoId(item.id);
        try {
            await osMarcarEtapa(osId, item.id, !item.dataConclusao);
            onAlterado();
        } catch (err) {
            onErro(err instanceof Error ? err.message : String(err));
        } finally {
            setSalvandoId(null);
        }
    };

    if (itens.length === 0) {
        return (
            <span className="cel-sub">
                Sem itens. O checklist vem das etapas dos tipos de serviço da OS, cadastradas em Serviços › Etapas.
            </span>
        );
    }

    return (
        <>
            <div className="checklist-progresso" aria-label={`${concluidos} de ${itens.length} etapas concluídas`}>
                <div className="checklist-progresso-barra" style={{ width: `${Math.round((concluidos / itens.length) * 100)}%` }} />
            </div>
            <p className="cel-sub" style={{ margin: '0.35rem 0 0.6rem' }}>{concluidos} de {itens.length} etapas concluídas</p>
            <ul className="checklist-os">
                {itens.map(item => (
                    <li key={item.id} className={item.dataConclusao ? 'is-concluido' : undefined}>
                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={Boolean(item.dataConclusao)}
                                disabled={!podeMarcar || salvandoId !== null}
                                onChange={() => alternar(item)}
                            />
                            <span>
                                <span className="cel-texto">{item.titulo}</span>
                                {item.descricao && <span className="cel-sub"> — {item.descricao}</span>}
                                {item.dataConclusao && <span className="cel-sub"> · concluída em {formatarDataBR(item.dataConclusao)}</span>}
                            </span>
                        </label>
                    </li>
                ))}
            </ul>
        </>
    );
};
