import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Modal } from '../../components/ui/Modal';
import { Paginacao } from '../../components/ui/Paginacao';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { ITipoServicoResumo, tiposServicoListar } from '../../services/catalogos.service';
import { contratoBuscarTodos, contratoDeletar, ContratoResumo } from '../../services/contratos.service';
import { pode } from '../../services/permissoes.service';
import { ClienteSelecionado } from '../ordemServico/clienteSelecionado';
import { SeletorCliente } from '../ordemServico/components/SeletorCliente';
import { ContratoTabela } from './components/ContratoTabela';

interface ListarContratoProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;
const ESPERA_BUSCA_MS = 400;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const ListarContrato: React.FC<ListarContratoProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'CONTRATO', 'criar');
    const podeEditar = pode(user, 'CONTRATO', 'editar');
    const podeExcluir = pode(user, 'CONTRATO', 'excluir');

    const [contratos, setContratos] = useState<ContratoResumo[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    // Filtros aplicados no backend: título, tipo de serviço e cliente
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [busca, setBusca] = useState('');
    const [titulo, setTitulo] = useState('');
    const [tipoServicoId, setTipoServicoId] = useState<number | null>(null);
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [escolhendoCliente, setEscolhendoCliente] = useState(false);

    const [paraDesativar, setParaDesativar] = useState<ContratoResumo | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
            const resultado = await contratoBuscarTodos(pagina, TAMANHO_PAGINA, {
                titulo,
                tipoServicoId: tipoServicoId ?? undefined,
                clienteId: cliente?.id,
            });
            setContratos(resultado.contratos);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, [pagina, titulo, tipoServicoId, cliente]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    useEffect(() => {
        tiposServicoListar().then(setTipos).catch(() => setTipos([]));
    }, []);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;
    const filtrando = Boolean(titulo) || tipoServicoId !== null || cliente !== null;

    const filtrarCliente = (escolhido: ClienteSelecionado | null) => {
        setCliente(escolhido);
        setPagina(1);
        setEscolhendoCliente(false);
    };

    const limparFiltros = () => {
        setBusca('');
        setTipoServicoId(null);
        filtrarCliente(null);
    };

    const abrir = (contrato: ContratoResumo) => onNavigate?.(montarCaminho('detalhe-contrato', { id: contrato.id }));
    const editar = (contrato: ContratoResumo) => onNavigate?.(montarCaminho('editar-contrato', { id: contrato.id }));

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setDesativando(true);
        try {
            await contratoDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Contrato nº ${paraDesativar.id} desativado.` });
            setParaDesativar(null);
            if (contratos.length === 1 && pagina > 1) setPagina(p => p - 1);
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
                    <p>Carregando contratos...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os contratos</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        if (contratos.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">📄</div>
                    <h3>Nenhum contrato encontrado</h3>
                    <p>{filtrando ? 'Nenhum contrato corresponde aos filtros.' : 'Ainda não há contratos ativos.'}</p>
                    {filtrando ? (
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={limparFiltros}>
                            Limpar Filtros
                        </button>
                    ) : podeCriar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-contrato')}>
                            + Novo Contrato
                        </button>
                    )}
                </div>
            );
        }
        return (
            <ContratoTabela
                contratos={contratos}
                onAbrir={abrir}
                onEditar={podeEditar ? editar : undefined}
                onDesativar={podeExcluir ? setParaDesativar : undefined}
            />
        );
    };

    return (
        <MainLayout currentView="contratos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1360px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos</span>
                        <h1 className="welcome-title">Contratos</h1>
                        <p className="welcome-subtitle">Contratos ativos, do mais novo para o mais antigo</p>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" onClick={carregar} disabled={loading} className="vital-btn vital-btn-secondary" title="Atualizar lista">
                            🔄 Atualizar
                        </button>
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-contrato')}>
                                + Novo Contrato
                            </button>
                        )}
                    </div>
                </header>

                {feedback && (
                    <Alert type={feedback.type} onClose={() => setFeedback(null)}>
                        {feedback.message}
                    </Alert>
                )}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar pelo título do contrato..."
                            value={busca}
                            onChange={e => setBusca(e.target.value)}
                        />
                        <span className="cliente-busca-icone">🔍</span>
                        {busca && (
                            <button type="button" className="cliente-busca-limpar" onClick={() => setBusca('')} aria-label="Limpar busca">
                                ✕
                            </button>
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
                            {tipos.map(t => (
                                <option key={t.id} value={t.id}>{t.titulo}</option>
                            ))}
                        </select>
                        {cliente ? (
                            <span className="filtro-chip">
                                👤 {cliente.nome}
                                <button type="button" onClick={() => filtrarCliente(null)} aria-label="Remover filtro de cliente">✕</button>
                            </span>
                        ) : (
                            <button type="button" className="vital-btn vital-btn-secondary" onClick={() => setEscolhendoCliente(true)}>
                                👤 Filtrar por cliente
                            </button>
                        )}
                    </div>
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}
                    {!loading && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={total}
                            rotuloRegistros="contratos"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {escolhendoCliente && (
                    <Modal titulo="Filtrar por cliente" larguraMaxima="720px" onFechar={() => setEscolhendoCliente(false)}>
                        <SeletorCliente selecionado={null} onSelecionar={filtrarCliente} />
                    </Modal>
                )}

                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar contrato"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar o contrato <strong>nº {paraDesativar.id} — {paraDesativar.titulo}</strong>?
                        {paraDesativar.situacao.codigo === 'ASSINADO' && <> Ele está <strong>assinado</strong>.</>} O contrato some das
                        listas, mas as versões, os aditivos e os PDFs continuam guardados.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarContrato;
