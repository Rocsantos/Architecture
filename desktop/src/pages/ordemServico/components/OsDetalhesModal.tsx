import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Modal } from '../../../components/ui/Modal';
import { useAuth } from '../../../services/auth.context';
import { ISituacao, situacoesListar } from '../../../services/catalogos.service';
import { osBuscarPorId, OrdemServicoResponse } from '../../../services/ordensServico.service';
import { pode } from '../../../services/permissoes.service';
import { formatarCnpj, formatarCpf, formatarDataBR, formatarDataCalendario } from '../../../utils/formatters';
import { descreverImovel } from '../clienteSelecionado';
import { participaDaOs } from '../os.situacao';
import { ChecklistOs } from './ChecklistOs';
import { nomeClienteOs, PrazoBadge, SituacaoBadge } from './OsBadges';
import { SituacaoOsPainel } from './SituacaoOsPainel';
import { TagsOsPainel } from './TagsOsPainel';

interface OsDetalhesModalProps {
    /** OS vinda da listagem, exibida enquanto a ficha completa (com documentos e histórico) é carregada */
    os: OrdemServicoResponse;
    onFechar: () => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onEditar?: (os: OrdemServicoResponse) => void;
    /** Chamado depois de mudar a situação ou o checklist, para a tela de trás recarregar */
    onAlterada?: () => void;
}

export const OsDetalhesModal: React.FC<OsDetalhesModalProps> = ({ os, onFechar, onEditar, onAlterada }) => {
    const { user } = useAuth();
    const [detalhes, setDetalhes] = useState<OrdemServicoResponse>(os);
    const [situacoes, setSituacoes] = useState<ISituacao[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [erroAcao, setErroAcao] = useState<string | null>(null);

    // GET /os/:id traz documentos e histórico, que não vêm na listagem
    const carregar = useCallback(async () => {
        try {
            setDetalhes(await osBuscarPorId(os.id));
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
        } finally {
            setCarregando(false);
        }
    }, [os.id]);

    useEffect(() => {
        carregar();
        situacoesListar().then(setSituacoes).catch(() => setSituacoes([]));
    }, [carregar]);

    const alterada = async () => {
        setErroAcao(null);
        await carregar();
        onAlterada?.();
    };

    const { cliente, imovel, servicos, documentos } = detalhes;
    const participa = participaDaOs(detalhes, user?.id, pode(user, 'OS', 'editar'));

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
            {erroAcao && <Alert type="error" onClose={() => setErroAcao(null)}>{erroAcao}</Alert>}
            <div className="ficha-blocos">
                <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--primary)' }}>📋 {detalhes.titulo}</h4>
                    {detalhes.projeto && <p className="cel-sub" style={{ margin: '0 0 0.5rem' }}>Projeto nº {detalhes.projeto.id} — {detalhes.projeto.titulo}</p>}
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
                        {cliente.pf
                            ? <div><strong>CPF:</strong> {formatarCpf(cliente.pf.cpf)}</div>
                            : cliente.pessoasJuridicas[0] && (
                                <div><strong>CNPJ:</strong> {formatarCnpj(cliente.pessoasJuridicas[0].pj.cnpj)}</div>
                            )}
                        <div><strong>E-mail:</strong> {cliente.email || '—'}</div>
                        {cliente.pessoasJuridicas.length > 0 && (
                            <div className="form-span-2">
                                <strong>Empresas:</strong> {cliente.pessoasJuridicas.map(v => v.pj.razaoSocial).join(', ')}
                            </div>
                        )}
                    </div>
                    <div className="ficha-divisor">
                        <strong>Imóvel:</strong> {imovel ? descreverImovel(imovel) : 'Sem imóvel vinculado'}
                    </div>
                </div>

                <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--accent-gold)' }}>📅 Prazos</h4>
                    <div className="ficha-grid">
                        <div><strong>Início:</strong> {formatarDataCalendario(detalhes.dataInicio)}</div>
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
                    <h4>🚦 Situação</h4>
                    <SituacaoOsPainel
                        os={detalhes}
                        situacoes={situacoes}
                        usuarioId={user?.id}
                        podeAlterar={participa && !carregando}
                        onAlterada={alterada}
                        onErro={setErroAcao}
                    />
                </div>

                <div className="ficha-bloco">
                    <h4>🏷️ Tags</h4>
                    <TagsOsPainel os={detalhes} podeAlterar={participa && !carregando} onAlterada={alterada} onErro={setErroAcao} />
                </div>

                <div className="ficha-bloco">
                    <h4>✅ Checklist</h4>
                    <ChecklistOs
                        osId={detalhes.id}
                        itens={detalhes.linhaDoTempo}
                        podeMarcar={participa}
                        onAlterado={alterada}
                        onErro={setErroAcao}
                    />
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
