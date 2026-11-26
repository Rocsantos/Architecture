import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Paginacao } from '../../components/ui/Paginacao';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import { modeloBriefingBuscarTodos, modeloBriefingDeletar, ModeloBriefingResumo } from '../../services/modelosBriefing.service';
import { pode } from '../../services/permissoes.service';
import { formatarDataBR } from '../../utils/formatters';

interface ListarModeloBriefingProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;
const ESPERA_BUSCA_MS = 400;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Modelos de briefing (ADR 016): filtro pelo título e pelo tipo de serviço */
export const ListarModeloBriefing: React.FC<ListarModeloBriefingProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'MODELO_BRIEFING', 'criar');
    const podeEditar = pode(user, 'MODELO_BRIEFING', 'editar');
    const podeExcluir = pode(user, 'MODELO_BRIEFING', 'excluir');

    const [modelos, setModelos] = useState<ModeloBriefingResumo[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [tipoServicoId, setTipoServicoId] = useState<number | null>(null);
    const [busca, setBusca] = useState('');
    const [titulo, setTitulo] = useState('');

    const [paraDesativar, setParaDesativar] = useState<ModeloBriefingResumo | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // O título é filtrado no backend: espera o usuário parar de digitar
    useEffect(() => {
        const timer = setTimeout(() => {
            setTitulo(busca.trim());
            setPagina(1);
        }, ESPERA_BUSCA_MS);
        return () => clearTimeout(timer);
    }, [busca]);

    const carregar = useCallback(async () => {
        setLoading(true);
        setErro(null);
        try {
            const resultado = await modeloBriefingBuscarTodos(pagina, TAMANHO_PAGINA, { tipoServicoId: tipoServicoId ?? undefined, titulo });
            setModelos(resultado.modelos);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, [pagina, tipoServicoId, titulo]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    useEffect(() => {
        tiposServicoListar().then(setTipos).catch(() => setTipos([]));
    }, []);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;
    const filtrando = Boolean(titulo) || tipoServicoId !== null;

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setDesativando(true);
        try {
            await modeloBriefingDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Modelo "${paraDesativar.titulo}" desativado.` });
            setParaDesativar(null);
            if (modelos.length === 1 && pagina > 1) setPagina(p => p - 1);
            else await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
            setParaDesativar(null);
        } finally {
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando modelos...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os modelos</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (modelos.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">📋</div>
                    <h3>Nenhum modelo de briefing</h3>
                    <p>{filtrando ? 'Nenhum modelo corresponde aos filtros.' : 'Monte o primeiro formulário de briefing.'}</p>
                    {!filtrando && podeCriar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-modelo-briefing')}>
                            + Novo Modelo
                        </button>
                    )}
                </div>
            );
        }
        return (
            <div style={{ overflowX: 'auto' }}>
                <table className="cliente-tabela">
                    <thead>
                        <tr>
                            <th>Modelo</th>
                            <th>Tipo de serviço</th>
                            <th>Campos</th>
                            <th>Briefings</th>
                            <th>Atualizado em</th>
                            <th className="col-acoes">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {modelos.map(modelo => (
                            <tr key={modelo.id}>
                                <td>
                                    <div className="cel-principal">{modelo.titulo}</div>
                                    {modelo.descricao && <div className="cel-sub texto-truncado">{modelo.descricao}</div>}
                                </td>
                                <td className="cel-texto">{modelo.tipoServico?.titulo ?? 'Qualquer'}</td>
                                <td className="cel-texto">{modelo._count.campos}</td>
                                <td className="cel-texto">{modelo._count.briefings}</td>
                                <td className="cel-texto">{formatarDataBR(modelo.atualizadoEm ?? modelo.criadoEm)}</td>
                                <td className="col-acoes">
                                    <div className="cel-acoes">
                                        <button
                                            type="button"
                                            className="vital-btn vital-btn-sm vital-btn-secondary"
                                            onClick={() => onNavigate?.(montarCaminho('editar-modelo-briefing', { id: modelo.id }))}
                                        >
                                            {podeEditar ? '✏️ Editar' : '👁 Ver'}
                                        </button>
                                        {podeCriar && (
                                            <button
                                                type="button"
                                                className="vital-btn vital-btn-sm vital-btn-ghost"
                                                onClick={() => onNavigate?.(`${montarCaminho('cadastrar-modelo-briefing', {})}?copiar=${modelo.id}`)}
                                                title="Novo modelo a partir deste"
                                            >
                                                ⧉ Duplicar
                                            </button>
                                        )}
                                        {podeExcluir && (
                                            <button
                                                type="button"
                                                className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                                onClick={() => setParaDesativar(modelo)}
                                                title="Desativar modelo"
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
    };

    return (
        <MainLayout currentView="modelos-briefing" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1100px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Briefing</span>
                        <h1 className="welcome-title">Modelos de Briefing</h1>
                        <p className="welcome-subtitle">Formulários reutilizáveis para conhecer o cliente antes do contrato</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-modelo-briefing')}>
                                + Novo Modelo
                            </button>
                        )}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar pelo título do modelo..."
                            value={busca}
                            onChange={e => setBusca(e.target.value)}
                        />
                        <span className="cliente-busca-icone">🔍</span>
                        {busca && (
                            <button type="button" className="cliente-busca-limpar" onClick={() => setBusca('')} aria-label="Limpar busca">✕</button>
                        )}
                    </div>
                    <div className="filtros-os">
                        <select
                            className="vital-input sem-icone"
                            value={tipoServicoId ?? ''}
                            onChange={e => {
                                setTipoServicoId(e.target.value ? Number(e.target.value) : null);
                                setPagina(1);
                            }}
                            aria-label="Filtrar por tipo de serviço"
                        >
                            <option value="">Todos os tipos de serviço</option>
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                        </select>
                    </div>
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}
                    {!loading && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={total}
                            rotuloRegistros="modelos"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar modelo"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar o modelo <strong>{paraDesativar.titulo}</strong>? Os briefings feitos com ele continuam com a cópia dos campos.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarModeloBriefing;
