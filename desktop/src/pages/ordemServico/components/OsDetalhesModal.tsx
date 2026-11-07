import React, { useEffect, useState } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { osBuscarPorId, OrdemServicoResponse } from '../../../services/ordensServico.service';
import { formatarCnpj, formatarCpf, formatarDataBR, formatarDataCalendario } from '../../../utils/formatters';
import { descreverImovel } from '../clienteSelecionado';
import { nomeClienteOs, PrazoBadge, SituacaoBadge } from './OsBadges';

interface OsDetalhesModalProps {
    /** OS vinda da listagem, exibida enquanto a ficha completa (com documentos) é carregada */
    os: OrdemServicoResponse;
    onFechar: () => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onEditar?: (os: OrdemServicoResponse) => void;
}

export const OsDetalhesModal: React.FC<OsDetalhesModalProps> = ({ os, onFechar, onEditar }) => {
    const [detalhes, setDetalhes] = useState<OrdemServicoResponse>(os);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    // GET /os/:id traz os documentos, que não vêm na listagem
    useEffect(() => {
        let ativo = true;
        osBuscarPorId(os.id)
            .then(completa => ativo && setDetalhes(completa))
            .catch(err => ativo && setErro(err instanceof Error ? err.message : String(err)))
            .finally(() => ativo && setCarregando(false));
        return () => { ativo = false; };
    }, [os.id]);

    const { cliente, imovel, servicos, documentos } = detalhes;
    const linhaDoTempo = [...detalhes.linhaDoTempo].sort((a, b) => a.dataCriacao.localeCompare(b.dataCriacao));

    return (
        <Modal
            titulo={`Ordem de Serviço #${detalhes.id}`}
            larguraMaxima="720px"
            onFechar={onFechar}
            acoes={
                <>
                    {onEditar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => onEditar(detalhes)}>
                            ✏️ Editar OS
                        </button>
                    )}
                    <button type="button" className="vital-btn vital-btn-secondary" onClick={onFechar}>
                        Fechar
                    </button>
                </>
            }
        >
            <div className="ficha-blocos">
                <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--primary)' }}>📋 {detalhes.titulo}</h4>
                    {detalhes.descricao && <p style={{ margin: '0 0 0.75rem' }}>{detalhes.descricao}</p>}
                    <div className="ficha-grid">
                        <div><strong>Situação:</strong> <SituacaoBadge situacao={detalhes.situacao} /></div>
                        <div><strong>Criada em:</strong> {formatarDataBR(detalhes.dataCriacao)}</div>
                        <div><strong>Responsável:</strong> {detalhes.responsavel.username}</div>
                        <div><strong>Revisor:</strong> {detalhes.revisor.username}</div>
                    </div>
                </div>

                <div className="ficha-bloco">
                    <h4>👤 Cliente</h4>
                    <div className="ficha-grid">
                        <div className="form-span-2"><strong>Nome:</strong> {nomeClienteOs(detalhes)}</div>
                        <div>
                            <strong>{cliente.pj ? 'CNPJ' : 'CPF'}:</strong>{' '}
                            {cliente.pj ? formatarCnpj(cliente.pj.cnpj) : formatarCpf(cliente.pf.cpf)}
                        </div>
                        <div><strong>E-mail:</strong> {cliente.email}</div>
                        {cliente.pj && <div><strong>Representante:</strong> {cliente.pf.nome}</div>}
                    </div>
                    <div className="ficha-divisor">
                        <strong>Imóvel:</strong> {imovel ? descreverImovel(imovel) : 'Sem imóvel vinculado'}
                    </div>
                </div>

                <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--accent-gold)' }}>📅 Prazos</h4>
                    <div className="ficha-grid">
                        <div>
                            <strong>Prazo:</strong> {formatarDataCalendario(detalhes.dataPrazo)} <PrazoBadge os={detalhes} />
                        </div>
                        <div><strong>Recebimento:</strong> {formatarDataCalendario(detalhes.dataRecebido)}</div>
                        <div><strong>Finalização:</strong> {formatarDataCalendario(detalhes.dataFinalizacao)}</div>
                    </div>
                </div>

                <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--accent-purple)' }}>🛠️ Serviços ({servicos.length})</h4>
                    {servicos.length === 0 ? (
                        <span className="cel-sub">Nenhum serviço vinculado.</span>
                    ) : (
                        <ul className="ficha-lista">
                            {servicos.map(s => (
                                <li key={s.id}>
                                    <strong>{s.tipoServico.titulo}</strong>
                                    {s.observacao && <div className="cel-sub">{s.observacao}</div>}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <div className="ficha-bloco">
                    <h4>🕒 Linha do Tempo</h4>
                    {linhaDoTempo.length === 0 ? (
                        <span className="cel-sub">Nenhum marco registrado.</span>
                    ) : (
                        <ol className="linha-tempo">
                            {linhaDoTempo.map(marco => (
                                <li key={marco.id} className={marco.dataConclusao ? 'is-concluido' : undefined}>
                                    <div className="cel-texto"><strong>{marco.titulo}</strong> · {marco.etapa.titulo}</div>
                                    {marco.descricao && <div className="cel-sub">{marco.descricao}</div>}
                                    <div className="cel-sub">
                                        Início: {formatarDataBR(marco.dataCriacao)}
                                        {marco.dataConclusao && ` • Concluído: ${formatarDataBR(marco.dataConclusao)}`}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </div>

                <div className="ficha-bloco">
                    <h4>📂 Documentos</h4>
                    {carregando ? (
                        <span className="cel-sub">Carregando documentos...</span>
                    ) : erro ? (
                        <span className="cel-sub">Não foi possível carregar os documentos: {erro}</span>
                    ) : documentos && documentos.length > 0 ? (
                        <ul className="ficha-lista">
                            {documentos.map(({ documento }) => (
                                <li key={documento.id}>
                                    <strong>{documento.descricao}</strong>
                                    <div className="ficha-documento">{documento.localizado}</div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <span className="cel-sub">Nenhum documento vinculado.</span>
                    )}
                </div>
            </div>
        </Modal>
    );
};
