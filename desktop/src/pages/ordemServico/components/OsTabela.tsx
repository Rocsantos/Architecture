import React from 'react';
import type { OrdemServicoResponse } from '../../../services/ordensServico.service';
import { formatarDataCalendario } from '../../../utils/formatters';
import { nomeClienteOs, PrazoBadge, SituacaoBadge, statusPrazo, TagsOs } from './OsBadges';

interface OsTabelaProps {
    ordens: OrdemServicoResponse[];
    onDetalhes: (os: OrdemServicoResponse) => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onEditar?: (os: OrdemServicoResponse) => void;
    onDesativar?: (os: OrdemServicoResponse) => void;
}

export const OsTabela: React.FC<OsTabelaProps> = ({ ordens, onDetalhes, onEditar, onDesativar }) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela">
            <thead>
                <tr>
                    <th>Nº</th>
                    <th>Ordem de Serviço</th>
                    <th>Cliente</th>
                    <th>Serviços</th>
                    <th>Situação</th>
                    <th>Equipe</th>
                    <th>Prazo</th>
                    <th className="col-acoes">Ações</th>
                </tr>
            </thead>
            <tbody>
                {ordens.map(os => {
                    const atrasada = statusPrazo(os).tipo === 'atrasada';
                    return (
                        <tr key={os.id} className={atrasada ? 'linha-atrasada' : undefined}>
                            <td className="cel-mono cel-texto">#{os.id}</td>
                            <td>
                                <div className="cel-principal">{os.titulo}</div>
                                {os.descricao && <div className="cel-sub texto-truncado" title={os.descricao}>{os.descricao}</div>}
                                <TagsOs tags={os.tags} />
                            </td>
                            <td>
                                <div className="cel-texto">{nomeClienteOs(os)}</div>
                                <div className="cel-sub">
                                    {os.imovel ? `${os.imovel.endereco.cidade} - ${os.imovel.endereco.estado}` : 'Sem imóvel vinculado'}
                                </div>
                                <div className="cel-sub">{os.projeto ? `Projeto nº ${os.projeto.id}` : 'Sem projeto'}</div>
                            </td>
                            <td>
                                <div className="cel-badges" style={{ marginTop: 0 }}>
                                    {os.servicos.length === 0
                                        ? <span className="cel-sub">—</span>
                                        : os.servicos.map(s => (
                                            <span key={s.id} className="badge-tipo" title={s.observacao ?? undefined}>
                                                {s.tipoServico.titulo}
                                            </span>
                                        ))}
                                </div>
                            </td>
                            <td><SituacaoBadge situacao={os.situacao} /></td>
                            <td>
                                <div className="cel-texto">Resp: {os.responsavel.username}</div>
                                <div className="cel-sub">Rev: {os.revisor.username}</div>
                            </td>
                            <td>
                                <div className="cel-texto">{formatarDataCalendario(os.dataPrazo)}</div>
                                <PrazoBadge os={os} />
                            </td>
                            <td className="col-acoes">
                                <div className="cel-acoes">
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onDetalhes(os)} title="Ver detalhes da OS">
                                        👁️ Detalhes
                                    </button>
                                    {onEditar && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onEditar(os)} title="Editar OS">
                                            ✏️ Editar
                                        </button>
                                    )}
                                    {onDesativar && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => onDesativar(os)} title="Desativar OS">
                                            🗑️
                                        </button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    </div>
);
