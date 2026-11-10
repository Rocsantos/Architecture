import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Paginacao } from '../../components/ui/Paginacao';
import { ApiError } from '../../services/api';
import { useAuth } from '../../services/auth.context';
import { pode } from '../../services/permissoes.service';
import { ISituacao, ITag, situacoesListar, tagsListar } from '../../services/catalogos.service';
import { osBuscarTodos, osDeletar, OrdemServicoResponse } from '../../services/ordensServico.service';
import { montarCaminho } from '../../routes/paths';
import { OsTabela } from './components/OsTabela';
import { OsDetalhesModal } from './components/OsDetalhesModal';
import { nomeClienteOs, statusPrazo } from './components/OsBadges';

interface ListarOrdemServicoProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;

/** Filtragem local pelos campos visíveis na listagem */
const correspondeBusca = (os: OrdemServicoResponse, termo: string) => {
    const texto = termo.toLowerCase();
    return [
        `#${os.id}`,
        os.titulo,
        os.descricao,
        nomeClienteOs(os),
        os.cliente.email,
        os.responsavel.username,
        os.revisor.username,
        ...os.servicos.map(s => s.tipoServico.titulo),
    ].some(v => v?.toLowerCase().includes(texto));
};

export const ListarOrdemServico: React.FC<ListarOrdemServicoProps> = ({ onNavigate }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const podeCriar = pode(user, 'OS', 'criar');
    const podeEditar = pode(user, 'OS', 'editar');
    const [ordens, setOrdens] = useState<OrdemServicoResponse[]>([]);
    const [totalRegistros, setTotalRegistros] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    const [situacoes, setSituacoes] = useState<ISituacao[]>([]);
    const [tags, setTags] = useState<ITag[]>([]);
    // Filtros aplicados no backend (`?situacaoId=` e `?tagId=`); a busca textual é local à página
    const [situacaoId, setSituacaoId] = useState<number | null>(null);
    const [tagId, setTagId] = useState<number | null>(null);
    const [busca, setBusca] = useState('');
    const [apenasAtrasadas, setApenasAtrasadas] = useState(false);

    const [osDetalhes, setOsDetalhes] = useState<OrdemServicoResponse | null>(null);
    const [osParaDesativar, setOsParaDesativar] = useState<OrdemServicoResponse | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const carregarOrdens = useCallback(async (page: number, situacao: number | null, tag: number | null) => {
        setLoading(true);
        setErro(null);
        try {
            const data = await osBuscarTodos(page, TAMANHO_PAGINA, {
                situacaoIds: situacao ? [situacao] : [],
                tagIds: tag ? [tag] : [],
            });
            setOrdens(data.ordensDeServico || []);
            setTotalRegistros(data.total || 0);
        } catch (err) {
            console.error('Erro ao buscar ordens de serviço:', err);
            setErro(err instanceof ApiError
                ? err.message
                : 'Não foi possível carregar as ordens de serviço do backend (verifique se a API está ativa na porta 3001).');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregarOrdens(pagina, situacaoId, tagId);
    }, [pagina, situacaoId, tagId, carregarOrdens]);

    useEffect(() => {
        // Sem situações o filtro apenas fica vazio; a listagem continua funcionando
        situacoesListar().then(setSituacoes).catch(() => setSituacoes([]));
        tagsListar().then(setTags).catch(() => setTags([]));
    }, []);

    const ordensFiltradas = useMemo(() => {
        const termo = busca.trim();
        return ordens.filter(os =>
            (!termo || correspondeBusca(os, termo)) &&
            (!apenasAtrasadas || statusPrazo(os).tipo === 'atrasada')
        );
    }, [ordens, busca, apenasAtrasadas]);

    const totalPaginas = Math.ceil(totalRegistros / TAMANHO_PAGINA) || 1;
    const filtrandoLocal = Boolean(busca.trim()) || apenasAtrasadas;

    const mudarSituacao = (valor: string) => {
        setSituacaoId(valor ? Number(valor) : null);
        setPagina(1);
    };

    const mudarTag = (valor: string) => {
        setTagId(valor ? Number(valor) : null);
        setPagina(1);
    };

    const limparFiltros = () => {
        setBusca('');
        setApenasAtrasadas(false);
        mudarSituacao('');
        mudarTag('');
    };

    // A OS nasce no projeto: o cadastro começa pela tela do projeto
    const novaOs = () => onNavigate?.('projetos');
    const editarOs = (os: OrdemServicoResponse) => navigate(montarCaminho('editar-os', { id: os.id }));

    const handleConfirmarDesativacao = async () => {
        if (!osParaDesativar) return;
        setDesativando(true);
        try {
            await osDeletar(osParaDesativar.id);
            setFeedback({ type: 'success', message: `Ordem de Serviço #${osParaDesativar.id} desativada com sucesso!` });
            setOsParaDesativar(null);

            // Último item da página: volta uma página (o efeito de `pagina` recarrega)
            if (ordens.length === 1 && pagina > 1) {
                setPagina(p => p - 1);
            } else {
                await carregarOrdens(pagina, situacaoId, tagId);
            }
        } catch (err) {
            setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Erro ao desativar a Ordem de Serviço.' });
        } finally {
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando ordens de serviço...</p>
                </div>
            );
        }

        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Erro na Conexão com a API</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={() => carregarOrdens(pagina, situacaoId, tagId)} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }

        if (ordensFiltradas.length === 0) {
            const filtrando = filtrandoLocal || situacaoId !== null || tagId !== null;
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">📋</div>
                    <h3>Nenhuma Ordem de Serviço localizada</h3>
                    <p>
                        {filtrando
                            ? 'Nenhuma OS corresponde aos filtros aplicados.'
                            : 'Ainda não existem ordens de serviço ativas cadastradas.'}
                    </p>
                    {filtrando ? (
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={limparFiltros}>
                            Limpar Filtros
                        </button>
                    ) : podeCriar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={novaOs}>
                            Ir para Projetos
                        </button>
                    )}
                </div>
            );
        }

        return (
            <OsTabela
                ordens={ordensFiltradas}
                onDetalhes={setOsDetalhes}
                onEditar={podeEditar ? editarOs : undefined}
                onDesativar={pode(user, 'OS', 'excluir') ? setOsParaDesativar : undefined}
            />
        );
    };

    return (
        <MainLayout currentView="servicos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1360px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Ordens de Serviço</span>
                        <h1 className="welcome-title">Ordens de Serviço</h1>
                        <p className="welcome-subtitle">OS ativas ordenadas pelo prazo de entrega, das mais urgentes às mais distantes</p>
                    </div>

                    <div className="cliente-header-acoes">
                        <button
                            type="button"
                            onClick={() => carregarOrdens(pagina, situacaoId, tagId)}
                            disabled={loading}
                            className="vital-btn vital-btn-secondary"
                            title="Atualizar lista"
                        >
                            🔄 Atualizar
                        </button>
                        {podeCriar && (
                            <button type="button" onClick={novaOs} className="vital-btn vital-btn-primary" title="A OS é criada dentro do projeto">
                                + Nova OS (pelo projeto)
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
                            placeholder="Buscar por nº, título, cliente, serviço ou equipe..."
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
                            value={situacaoId ?? ''}
                            onChange={e => mudarSituacao(e.target.value)}
                            aria-label="Filtrar por situação"
                        >
                            <option value="">Todas as situações</option>
                            {situacoes.map(s => (
                                <option key={s.id} value={s.id}>{s.nome}</option>
                            ))}
                        </select>
                        <select
                            className="vital-input sem-icone"
                            value={tagId ?? ''}
                            onChange={e => mudarTag(e.target.value)}
                            aria-label="Filtrar por tag"
                        >
                            <option value="">Todas as tags</option>
                            {tags.map(t => (
                                <option key={t.id} value={t.id}>{t.nome}</option>
                            ))}
                        </select>
                        <label className="checkbox-label">
                            <input type="checkbox" checked={apenasAtrasadas} onChange={e => setApenasAtrasadas(e.target.checked)} />
                            Apenas atrasadas
                        </label>
                    </div>

                    {filtrandoLocal && (
                        <p className="cliente-busca-dica">
                            Busca e "Apenas atrasadas" consideram as {ordens.length} OS desta página
                            {situacaoId !== null || tagId !== null ? ' (já filtradas pela situação e pela tag)' : ''}.
                        </p>
                    )}
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}

                    {!loading && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={totalRegistros}
                            rotuloRegistros="ordens de serviço"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {osDetalhes && (
                    <OsDetalhesModal
                        os={osDetalhes}
                        onFechar={() => setOsDetalhes(null)}
                        onAlterada={() => carregarOrdens(pagina, situacaoId, tagId)}
                        onEditar={podeEditar ? os => {
                            setOsDetalhes(null);
                            editarOs(os);
                        } : undefined}
                    />
                )}

                {osParaDesativar && (
                    <ConfirmacaoModal
                        titulo="Confirmar Desativação da OS"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={handleConfirmarDesativacao}
                        onCancelar={() => setOsParaDesativar(null)}
                    >
                        Tem certeza que deseja desativar a Ordem de Serviço{' '}
                        <strong>#{osParaDesativar.id} — {osParaDesativar.titulo}</strong>
                        {' '}do cliente <strong>{nomeClienteOs(osParaDesativar)}</strong>?
                        A OS deixa de aparecer na listagem, mas seus serviços e histórico são preservados.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarOrdemServico;
