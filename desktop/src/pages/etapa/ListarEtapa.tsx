import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import { etapaBuscarTodos, etapaDeletar, etapaOrdenar, EtapaResponse } from '../../services/etapas.service';
import { pode } from '../../services/permissoes.service';
import { EtapaModal } from './components/EtapaModal';

interface ListarEtapaProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Etapas de cada tipo de serviço, na ordem em que viram o checklist da OS (regra 4) */
export const ListarEtapa: React.FC<ListarEtapaProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'TIPO_SERVICO', 'criar');
    const podeEditar = pode(user, 'TIPO_SERVICO', 'editar');
    const podeExcluir = pode(user, 'TIPO_SERVICO', 'excluir');

    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [tipoId, setTipoId] = useState<number | null>(null);
    const [etapas, setEtapas] = useState<EtapaResponse[]>([]);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [editando, setEditando] = useState<EtapaResponse | 'nova' | null>(null);
    const [paraDesativar, setParaDesativar] = useState<EtapaResponse | null>(null);
    const [ocupado, setOcupado] = useState(false);

    useEffect(() => {
        tiposServicoListar()
            .then(lista => {
                setTipos(lista);
                setTipoId(atual => atual ?? lista[0]?.id ?? null);
            })
            .catch(err => setErro(mensagemDe(err)));
    }, []);

    const carregar = useCallback(async () => {
        if (tipoId === null) return;
        setCarregando(true);
        setErro(null);
        try {
            setEtapas(await etapaBuscarTodos(tipoId));
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [tipoId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const tipo = tipos.find(t => t.id === tipoId);

    const mover = async (indice: number, direcao: -1 | 1) => {
        if (tipoId === null) return;
        const nova = [...etapas];
        [nova[indice], nova[indice + direcao]] = [nova[indice + direcao], nova[indice]];
        setOcupado(true);
        try {
            setEtapas(await etapaOrdenar(tipoId, nova.map(e => e.id)));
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
            await etapaDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Etapa "${paraDesativar.titulo}" desativada.` });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setParaDesativar(null);
            setOcupado(false);
        }
    };

    const renderEtapas = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando etapas...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar as etapas</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (etapas.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🧩</div>
                    <h3>Nenhuma etapa neste tipo de serviço</h3>
                    <p>Sem etapas, o checklist das OS deste serviço fica vazio.</p>
                    {podeCriar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova etapa</button>
                    )}
                </div>
            );
        }
        return (
            <ol className="lista-etapas">
                {etapas.map((etapa, indice) => (
                    <li key={etapa.id}>
                        <span className="lista-etapas-numero">{indice + 1}</span>
                        <div className="lista-etapas-texto">
                            <div className="cel-principal">{etapa.titulo}</div>
                            {etapa.descricao && <div className="cel-sub">{etapa.descricao}</div>}
                        </div>
                        <div className="cel-acoes">
                            {podeEditar && (
                                <>
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => mover(indice, -1)}
                                        disabled={ocupado || indice === 0} title="Subir" aria-label="Subir">↑</button>
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => mover(indice, 1)}
                                        disabled={ocupado || indice === etapas.length - 1} title="Descer" aria-label="Descer">↓</button>
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setEditando(etapa)} disabled={ocupado}>
                                        ✏️
                                    </button>
                                </>
                            )}
                            {podeExcluir && (
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => setParaDesativar(etapa)}
                                    disabled={ocupado} title="Desativar etapa">🗑️</button>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        );
    };

    return (
        <MainLayout currentView="etapas" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '900px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Etapas</span>
                        <h1 className="welcome-title">Etapas dos Serviços</h1>
                        <p className="welcome-subtitle">Cada OS ganha um checklist com as etapas dos seus tipos de serviço, nesta ordem</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && tipo && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova etapa</button>
                        )}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="filtros-os">
                        <select
                            className="vital-input sem-icone"
                            value={tipoId ?? ''}
                            onChange={e => setTipoId(e.target.value ? Number(e.target.value) : null)}
                            aria-label="Tipo de serviço"
                        >
                            {tipos.length === 0 && <option value="">Nenhum tipo de serviço cadastrado</option>}
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                        </select>
                    </div>
                    {tipo && <p className="cliente-busca-dica">{tipo.descricao}</p>}
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">{renderEtapas()}</div>

                {editando && tipo && (
                    <EtapaModal
                        tipoServicoId={tipo.id}
                        tipoServicoTitulo={tipo.titulo}
                        etapa={editando === 'nova' ? null : editando}
                        onFechar={() => setEditando(null)}
                        onSalva={() => { setEditando(null); carregar(); }}
                    />
                )}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar etapa"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={ocupado}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar a etapa <strong>{paraDesativar.titulo}</strong>? Ela sai das OS novas; os checklists já criados continuam.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarEtapa;
