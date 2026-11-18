import React from 'react';
import type { NoTipo } from '../contrato.arvore';

interface ChecklistTiposServicoProps {
    arvore: NoTipo[];
    marcados: number[];
    desabilitado?: boolean;
    onAlternarPai: (no: NoTipo) => void;
    onAlternarFilho: (id: number) => void;
}

/** Checklist em árvore dos tipos de serviço (ADR 012): cada pai com os filhos logo abaixo */
export const ChecklistTiposServico: React.FC<ChecklistTiposServicoProps> = ({ arvore, marcados, desabilitado, onAlternarPai, onAlternarFilho }) => (
    <div className="arvore-tipos">
        {arvore.map(no => {
            const paiMarcado = marcados.includes(no.tipo.id);
            const filhosMarcados = no.filhos.filter(f => marcados.includes(f.id)).length;
            return (
                <div key={no.tipo.id} className="arvore-tipos-grupo">
                    <label className="checkbox-label arvore-tipos-pai">
                        <input
                            type="checkbox"
                            checked={paiMarcado}
                            // Pai desmarcado com algum filho marcado: estado intermediário
                            ref={el => { if (el) el.indeterminate = !paiMarcado && filhosMarcados > 0; }}
                            onChange={() => onAlternarPai(no)}
                            disabled={desabilitado}
                        />
                        <span>
                            {no.tipo.titulo}
                            {no.filhos.length > 0 && <span className="cel-sub"> · {filhosMarcados} de {no.filhos.length}</span>}
                        </span>
                    </label>
                    {no.filhos.length > 0 && (
                        <div className="arvore-tipos-filhos">
                            {no.filhos.map(filho => (
                                <label key={filho.id} className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={marcados.includes(filho.id)}
                                        onChange={() => onAlternarFilho(filho.id)}
                                        disabled={desabilitado}
                                    />
                                    {filho.titulo}
                                </label>
                            ))}
                        </div>
                    )}
                </div>
            );
        })}
    </div>
);
