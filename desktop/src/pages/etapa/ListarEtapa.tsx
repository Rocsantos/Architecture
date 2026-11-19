import React, { useCallback, useEffect, useState } from 'react';
import { Fluxograma } from '../../components/fluxograma/Fluxograma';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import {
    ConexaoFluxo,
    etapaBuscarFluxo,
    etapaDeletar,
    EtapaResponse,
    etapaSalvarFluxo,
    TemplateFluxo,
} from '../../services/etapas.service';
import { pode } from '../../services/permissoes.service';
import { EtapaModal } from './components/EtapaModal';

interface ListarEtapaProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Templates do fluxograma (ADR 013): as etapas de cada tipo de serviço nas colunas das fases.
 * Com os associados à mostra, o pai acumula as etapas dos filhos nas mesmas fases, como no projeto.
 */
export const ListarEtapa: React.FC<ListarEtapaProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'TIPO_SERVICO', 'criar');
    const podeEditar = pode(user, 'TIPO_SERVICO', 'editar');
    const podeExcluir = pode(user, 'TIPO_SERVICO', 'excluir');

    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [tipoId, setTipoId] = useState<number | null>(null);
    const [comAssociados, setComAssociados] = useState(true);
    const [template, setTemplate] = useState<TemplateFluxo | null>(null);
    /** Cards e setas como estão no editor, ainda sem gravar */
    const [etapas, setEtapas] = useState<EtapaResponse[]>([]);
    const [conexoes, setConexoes] = useState<ConexaoFluxo[]>([]);
    const [alterado, setAlterado] = useState(false);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [editando, setEditando] = useState<EtapaResponse | 'nova' | null>(null);
    const [paraDesativar, setParaDesativar] = useState<EtapaResponse | null>(null);

    useEffect(() => {
        tiposServicoListar()
            .then(lista => {
                setTipos(lista);
                setTipoId(atual => atual ?? lista[0]?.id ?? null);
            })
            .catch(err => setErro(mensagemDe(err)));
    }, []);

    const tipo = tipos.find(t => t.id === tipoId);
    const temFilhos = Boolean(tipo?.filhosIds.length);

    const carregar = useCallback(async () => {
        if (tipoId === null) return;
        setCarregando(true);
        setErro(null);
        try {
            const dados = await etapaBuscarFluxo(tipoId, comAssociados);
            setTemplate(dados);
            setEtapas(dados.etapas);
            setConexoes(dados.conexoes);
            setAlterado(false);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [tipoId, comAssociados]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const mudar = (novas: EtapaResponse[], novasConexoes: ConexaoFluxo[]) => {
        setEtapas(novas);
        setConexoes(novasConexoes);
        setAlterado(true);
    };

    const salvar = async () => {
        setSalvando(true);
        try {
            // Etapas sem fase (anteriores às fases) ficam onde estão até alguém escolher a fase delas
            const posicoes = etapas.flatMap(e => (e.faseId ? [{ id: e.id, faseId: e.faseId, ordem: e.ordem }] : []));
            await etapaSalvarFluxo(posicoes, conexoes);
            setFeedback({ type: 'success', message: 'Template gravado. Os projetos assinados daqui em diante usam este fluxo.' });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setSalvando(true);
        try {
            await etapaDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Etapa "${paraDesativar.titulo}" desativada.` });
            setParaDesativar(null);
            setEditando(null);
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    const semFases = template !== null && !template.fases.some(f => f.ativo);

    const renderTemplate = () => {
        if (carregando && !template) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando o template...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o template</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (!template) return null;
        if (semFases) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🧱</div>
                    <h3>Cadastre as fases primeiro</h3>
                    <p>As fases são as colunas do fluxograma. Cada etapa fica numa fase.</p>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('fases')}>Ir para as fases</button>
                </div>
            );
        }
        return (
            <>
                <div className="fluxo-barra">
                    <span className="cel-sub">
                        {etapas.length} etapa(s){alterado && ' · alterações sem gravar'}
                    </span>
                    <div className="fluxo-barra-acoes">
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setEditando('nova')}
                                disabled={alterado} title={alterado ? 'Grave ou descarte as mudanças do fluxo antes' : undefined}>
                                + Nova etapa
                            </button>
                        )}
                        {podeEditar && alterado && (
                            <>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={carregar} disabled={salvando}>Descartar</button>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={salvar} disabled={salvando}>
                                    {salvando ? 'Gravando...' : 'Gravar template'}
                                </button>
                            </>
                        )}
                    </div>
                </div>
                <Fluxograma
                    fases={template.fases}
                    cards={etapas}
                    conexoes={conexoes}
                    editavel={podeEditar}
                    onMudar={mudar}
                    onAbrirCard={etapa => (podeEditar && !alterado ? setEditando(etapa) : undefined)}
                    altura={560}
                    renderCard={etapa => (
                        <>
                            <div className="fluxo-card-titulo" title={etapa.descricao ?? undefined}>{etapa.titulo}</div>
                            {comAssociados && temFilhos && <span className="fluxo-card-tipo">{etapa.tipoServico.titulo}</span>}
                        </>
                    )}
                />
                {podeEditar && (
                    <p className="cel-sub fluxo-dica">
                        Arraste o card para outra posição ou fase. Ligue os pontos dos cards para criar uma seta; selecione a seta e tecle Delete para apagar.
                        Clique no card para editar.
                    </p>
                )}
            </>
        );
    };

    return (
        <MainLayout currentView="etapas" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1200px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Templates</span>
                        <h1 className="welcome-title">Fluxos dos Serviços</h1>
                        <p className="welcome-subtitle">O fluxograma de cada tipo de serviço. Na assinatura do contrato, ele é copiado para o projeto</p>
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
                            disabled={alterado}
                            title={alterado ? 'Grave ou descarte as mudanças do fluxo antes' : undefined}
                        >
                            {tipos.length === 0 && <option value="">Nenhum tipo de serviço cadastrado</option>}
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                        </select>
                        {temFilhos && (
                            <label className="checkbox-label">
                                <input type="checkbox" checked={comAssociados} onChange={e => setComAssociados(e.target.checked)} disabled={alterado} />
                                Com as etapas dos serviços associados
                            </label>
                        )}
                    </div>
                    {tipo && <p className="cliente-busca-dica">{tipo.descricao}</p>}
                </div>

                <div className="dashboard-panel-card">{renderTemplate()}</div>

                {editando && template && (
                    <EtapaModal
                        tipos={template.tipos}
                        fases={template.fases}
                        etapa={editando === 'nova' ? null : editando}
                        onFechar={() => setEditando(null)}
                        onSalva={() => { setEditando(null); carregar(); }}
                        onDesativar={podeExcluir ? setParaDesativar : undefined}
                    />
                )}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar etapa"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={salvando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar a etapa <strong>{paraDesativar.titulo}</strong>? Ela sai do template e das setas;
                        os projetos já criados continuam com a cópia deles.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarEtapa;
