import React from 'react';
import { ContratoResumo, nomeClienteContrato } from '../../../services/contratos.service';
import { formatarDataBR } from '../../../utils/formatters';
import { SituacaoContratoBadge } from './SituacaoContratoBadge';

interface ContratoTabelaProps {
    contratos: ContratoResumo[];
    onAbrir: (contrato: ContratoResumo) => void;
    /** Sem o callback, a ação não aparece (sem permissão) */
    onEditar?: (contrato: ContratoResumo) => void;
    onDesativar?: (contrato: ContratoResumo) => void;
}

export const ContratoTabela: React.FC<ContratoTabelaProps> = ({ contratos, onAbrir, onEditar, onDesativar }) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela">
            <thead>
                <tr>
                    <th>Contrato</th>
                    <th>Cliente e imóvel</th>
                    <th>Serviços</th>
                    <th>Situação</th>
                    <th className="col-acoes">Ações</th>
                </tr>
            </thead>
            <tbody>
                {contratos.map(contrato => (
                    <tr key={contrato.id}>
                        <td>
                            <div className="cel-principal">nº {contrato.id} — {contrato.titulo}</div>
                            <div className="cel-sub">Criado em {formatarDataBR(contrato.criadoEm)}</div>
                        </td>
                        <td>
                            <div className="cel-texto">{nomeClienteContrato(contrato)}</div>
                            <div className="cel-sub texto-truncado">
                                {contrato.imovel.endereco.logradouro}, {contrato.imovel.endereco.numero} — {contrato.imovel.endereco.cidade}/{contrato.imovel.endereco.estado}
                            </div>
                        </td>
                        <td>
                            {contrato.tiposServico.map(t => (
                                <span key={t.tipoServicoId} className="badge-tipo contrato-servico">{t.tipoServico.titulo}</span>
                            ))}
                        </td>
                        <td>
                            <SituacaoContratoBadge situacao={contrato.situacao} />
                            <div className="cel-sub">
                                {contrato._count.versoes} versão(ões)
                                {contrato._count.aditivos > 0 && ` • ${contrato._count.aditivos} aditivo(s)`}
                            </div>
                        </td>
                        <td className="col-acoes">
                            <div className="cel-acoes">
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={() => onAbrir(contrato)}>
                                    Abrir
                                </button>
                                {onEditar && (
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onEditar(contrato)}>
                                        ✏️
                                    </button>
                                )}
                                {onDesativar && (
                                    <button
                                        type="button"
                                        className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                        onClick={() => onDesativar(contrato)}
                                        title="Desativar contrato"
                                    >
                                        🗑️
                                    </button>
                                )}
                            </div>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);
