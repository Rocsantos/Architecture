import React from 'react';
import { agruparTiposDoContrato, type TipoDoContrato } from '../../../services/contratos.service';

interface ServicosContratadosProps {
    tipos: TipoDoContrato[];
    /** Lista os filhos ao lado do pai. Sem ele (tabelas), mostra só a quantidade */
    detalhado?: boolean;
}

/** Tipos de serviço do contrato agrupados como no checklist em árvore (ADR 012) */
export const ServicosContratados: React.FC<ServicosContratadosProps> = ({ tipos, detalhado }) => (
    <>
        {agruparTiposDoContrato(tipos).map(grupo => detalhado ? (
            <div key={grupo.id} className="servicos-grupo">
                <span className="badge-tipo contrato-servico">{grupo.titulo}</span>
                {grupo.filhos.length > 0 && <span className="cel-sub">{grupo.filhos.join(' · ')}</span>}
            </div>
        ) : (
            <span key={grupo.id} className="badge-tipo contrato-servico" title={grupo.filhos.join(', ') || undefined}>
                {grupo.titulo}{grupo.filhos.length > 0 && ` +${grupo.filhos.length}`}
            </span>
        ))}
    </>
);
