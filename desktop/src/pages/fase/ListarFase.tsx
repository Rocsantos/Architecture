import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { useAuth } from '../../services/auth.context';
import { fasesListar } from '../../services/catalogos.service';
import { faseAtualizar, faseDeletar, IFase } from '../../services/fases.service';
import { pode } from '../../services/permissoes.service';
import { FaseModal } from './components/FaseModal';

interface ListarFaseProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Catálogo das fases (ADR 013): as colunas do fluxograma, na ordem da esquerda para a direita */
export const ListarFase: React.FC<ListarFaseProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'TIPO_SERVICO', 'criar');
    const podeEditar = pode(user, 'TIPO_SERVICO', 'editar');
    const podeExcluir = pode(user, 'TIPO_SERVICO', 'excluir');

    const [fases, setFases] = useState<IFase[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [editando, setEditando] = useState<IFase | 'nova' | null>(null);
    const [paraDesativar, setParaDesativar] = useState<IFase | null>(null);
    const [ocupado, setOcupado] = useState(false);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro(null);
        try {
            setFases(await fasesListar());
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, []);

    useEffect(() => {
        carregar();
    }, [carregar]);

    /** Troca a posição com a fase vizinha: duas colunas trocam de lugar */
    const mover = async (indice: number, direcao: -1 | 1) => {
        const atual = fases[indice];
        const vizinha = fases[indice + direcao];
        if (!atual || !vizinha) return;
        setOcupado(true);
        try {
            // Ordens iguais não trocariam de lugar: a de cima recebe a menor
            const [menor, maior] = atual.ordem === vizinha.ordem
                ? [Math.min(indice, indice + direcao) + 1, Math.max(indice, indice + direcao) + 1]
                : [Math.min(atual.ordem, vizinha.ordem), Math.max(atual.ordem, vizinha.ordem)];
            await faseAtualizar(atual.id, { ordem: direcao < 0 ? menor : maior });
            await faseAtualizar(vizinha.id, { ordem: direcao < 0 ? maior : menor });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setOcupado(false);
        }
    };

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setOcupado(true);
        try {
            await faseDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Fase "${paraDesativar.nome}" desativada.` });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setParaDesativar(null);
            setOcupado(false);
        }
    };

    const renderLista = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando fases...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar as fases</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (fases.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🧱</div>
                    <h3>Nenhuma fase cadastrada</h3>
                    <p>Cadastre as fases do trabalho, como Levantamento, Anteprojeto e Executivo. Elas viram as colunas dos fluxogramas.</p>
                    {podeCriar && <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova fase</button>}
                </div>
            );
        }
        return (
            <table className="cliente-tabela">
                <thead>
                    <tr>
                        <th style={{ width: '5rem' }}>Coluna</th>
                        <th>Fase</th>
                        <th className="col-acoes">Ações</th>
                    </tr>
                </thead>
                <tbody>
                    {fases.map((fase, indice) => (
                        <tr key={fase.id}>
                            <td className="cel-texto">{indice + 1}</td>
                            <td className="cel-principal">{fase.nome}</td>
                            <td className="col-acoes">
                                <div className="cel-acoes">
                                    {podeEditar && (
                                        <>
                                            <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => mover(indice, -1)}
                                                disabled={ocupado || indice === 0} title="Mover para a esquerda" aria-label="Mover para a esquerda">←</button>
                                            <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => mover(indice, 1)}
                                                disabled={ocupado || indice === fases.length - 1} title="Mover para a direita" aria-label="Mover para a direita">→</button>
                                            <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setEditando(fase)} disabled={ocupado}>
                                                ✏️ Editar
                                            </button>
                                        </>
                                    )}
                                    {podeExcluir && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => setParaDesativar(fase)}
                                            disabled={ocupado} title="Desativar fase">🗑️</button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    };

    return (
        <MainLayout currentView="fases" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '900px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Fases</span>
                        <h1 className="welcome-title">Fases dos Serviços</h1>
                        <p className="welcome-subtitle">As colunas dos fluxogramas, iguais para todos os tipos de serviço</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova fase</button>}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-tabela-card">{renderLista()}</div>

                {editando && (
                    <FaseModal
                        fase={editando === 'nova' ? null : editando}
                        onFechar={() => setEditando(null)}
                        onSalva={() => { setEditando(null); carregar(); }}
                    />
                )}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar fase"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={ocupado}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar a fase <strong>{paraDesativar.nome}</strong>? Ela não recebe etapas novas; as que já estão nela
                        continuam na coluna.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarFase;
