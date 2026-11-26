import React from 'react';
import type { ImovelDoContrato } from '../../../services/contratos.service';
import { descreverImovel } from '../../ordemServico/clienteSelecionado';
import { ServicosContratados } from './ServicosContratados';

interface ImoveisDoContratoProps {
    imoveis: ImovelDoContrato[];
    /** Cada imóvel numa linha com os serviços dele. Sem ele (tabelas), só o primeiro endereço e a quantidade */
    detalhado?: boolean;
}

/** Imóveis do contrato na ordem, cada um com os tipos de serviço marcados para ele (ADR 016) */
export const ImoveisDoContrato: React.FC<ImoveisDoContratoProps> = ({ imoveis, detalhado }) => {
    if (!detalhado) {
        const [primeiro] = imoveis;
        if (!primeiro) return null;
        const { logradouro, numero, cidade, estado } = primeiro.imovel;
        return (
            <>
                {logradouro}, {numero} — {cidade}/{estado}
                {imoveis.length > 1 && ` (+${imoveis.length - 1} imóvel${imoveis.length > 2 ? 'is' : ''})`}
            </>
        );
    }
    return (
        <div className="imoveis-contrato">
            {imoveis.map((item, indice) => (
                <div key={item.imovelId} className="imoveis-contrato-item">
                    <div>
                        <strong>{imoveis.length > 1 ? `Imóvel ${indice + 1}: ` : 'Imóvel: '}</strong>
                        {descreverImovel(item.imovel)}
                    </div>
                    <div className="imoveis-contrato-servicos">
                        <ServicosContratados tipos={item.tiposServico} detalhado />
                    </div>
                </div>
            ))}
        </div>
    );
};
