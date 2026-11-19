import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { osDeletar, OrdemServicoResponse } from '../../services/ordensServico.service';
import { pode } from '../../services/permissoes.service';
import { nomeClienteProjeto, projetoBuscarPorId, projetoDeletar, ProjetoResponse } from '../../services/projetos.service';
import { formatarDataBR } from '../../utils/formatters';
import { descreverImovel } from '../ordemServico/clienteSelecionado';
import { FiltrosOs } from '../ordemServico/components/FiltrosOs';
import { GanttOs } from '../ordemServico/components/GanttOs';
import { OsModal } from '../ordemServico/components/OsModal';
import { OsTabela } from '../ordemServico/components/OsTabela';
import { useCatalogosVisao } from '../ordemServico/hooks/useCatalogosVisao';
import { FILTROS_VAZIOS, FiltrosVisao, passaNosFiltros } from '../ordemServico/os.visao';
import { ROUTE_PATHS } from '../../routes/paths';
import { ServicosContratados } from '../contrato/components/ServicosContratados';
import { LinhaDoTempoProjeto } from './components/LinhaDoTempoProjeto';

interface DetalheProjetoProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const DetalheProjeto: React.FC<DetalheProjetoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const projetoId = Number(id);
    const { user } = useAuth();

    const [projeto, setProjeto] = useState<ProjetoResponse | null>(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    /** OS aberta na modal: existente (`osId`) ou nova no projeto, talvez numa etapa */
    const [osAberta, setOsAberta] = useState<{ osId?: number; linhaDoTempoId?: number | null } | null>(null);
    /** Muda quando uma OS muda, para a linha do tempo recarregar as OS dos cards */
    const [versaoLinha, setVersaoLinha] = useState(0);
    const [osParaDesativar, setOsParaDesativar] = useState<OrdemServicoResponse | null>(null);
    const [desativarProjeto, setDesativarProjeto] = useState(false);
    const [processando, setProcessando] = useState(false);
    const { situacoes, tags } = useCatalogosVisao();
    // As OS do projeto já vêm carregadas: os filtros do Gantt rodam no navegador
    const [filtrosGantt, setFiltrosGantt] = useState<FiltrosVisao>(FILTROS_VAZIOS);

    const carregar = useCallback(async () => {
        setErro(null);
        try {
            setProjeto(await projetoBuscarPorId(projetoId));
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [projetoId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const abrirOs = (os: OrdemServicoResponse) => setOsAberta({ osId: os.id });

    const confirmarDesativarOs = async () => {
        if (!osParaDesativar) return;
        setProcessando(true);
        try {
            await osDeletar(osParaDesativar.id);
            setFeedback({ type: 'success', message: `OS #${osParaDesativar.id} desativada.` });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setOsParaDesativar(null);
            setProcessando(false);
        }
    };

    const confirmarDesativarProjeto = async () => {
        setProcessando(true);
        try {
            await projetoDeletar(projetoId);
            onNavigate?.('projetos');
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
            setDesativarProjeto(false);
            setProcessando(false);
        }
    };

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando projeto...</p>
                </div>
            );
        }
        if (erro || !projeto) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o projeto</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        const { contrato, ordensDeServico } = projeto;
        const concluidas = ordensDeServico.filter(os => os.situacao?.categoria.codigo === 'CONCLUIDA').length;
        const ordensDoGantt = ordensDeServico.filter(os => passaNosFiltros(os, filtrosGantt));

        return (
            <>
                <div className="dashboard-panel-card secao-card">
                    <div className="ficha-grid contrato-dados">
                        <div className="form-span-2">
                            <strong>Contrato:</strong>{' '}
                            <button
                                type="button"
                                className="vital-btn vital-btn-sm vital-btn-ghost"
                                onClick={() => onNavigate?.(montarCaminho('detalhe-contrato', { id: contrato.id }))}
                            >
                                nº {contrato.id} — {contrato.titulo}
                            </button>
                        </div>
                        <div className="form-span-2"><strong>Cliente:</strong> {nomeClienteProjeto(projeto)}</div>
                        <div className="form-span-2"><strong>Imóvel:</strong> {descreverImovel(contrato.imovel)}</div>
                        <div className="form-span-2">
                            <strong>Serviços:</strong>{' '}
                            <ServicosContratados tipos={contrato.tiposServico} detalhado />
                        </div>
                        <div><strong>Criado em:</strong> {formatarDataBR(projeto.criadoEm)}</div>
                        <div><strong>OS concluídas:</strong> {concluidas} de {ordensDeServico.length}</div>
                        {projeto.observacao && <div className="form-span-2"><strong>Observação:</strong> {projeto.observacao}</div>}
                    </div>
                </div>

                <SecaoCard
                    titulo="🗺️ Linha do Tempo"
                    descricao="Fluxograma do projeto, copiado dos templates na assinatura do contrato. As fases são as colunas, e cada etapa pode ter várias OS."
                >
                    <LinhaDoTempoProjeto
                        key={versaoLinha}
                        projetoId={projeto.id}
                        podeEditar={pode(user, 'PROJETO', 'editar')}
                        podeCriarOs={pode(user, 'OS', 'criar')}
                        onNovaOs={item => setOsAberta({ linhaDoTempoId: item.id })}
                        onAbrirOs={osId => setOsAberta({ osId })}
                    />
                </SecaoCard>

                <SecaoCard
                    titulo="📋 Ordens de Serviço"
                    descricao="OS ativas do projeto, pelo prazo. Abra uma OS para mudar a situação ou as tags."
                    acao={pode(user, 'OS', 'criar') && (
                        <button
                            type="button"
                            className="vital-btn vital-btn-primary"
                            onClick={() => setOsAberta({})}
                        >
                            + Nova OS
                        </button>
                    )}
                >
                    {ordensDeServico.length === 0 ? (
                        <p className="cel-sub">Nenhuma OS ativa neste projeto.</p>
                    ) : (
                        <OsTabela
                            ordens={ordensDeServico}
                            onDetalhes={abrirOs}
                            onEditar={pode(user, 'OS', 'editar') ? abrirOs : undefined}
                            onDesativar={pode(user, 'OS', 'excluir') ? setOsParaDesativar : undefined}
                        />
                    )}
                </SecaoCard>

                {ordensDeServico.length > 0 && (
                    <SecaoCard
                        titulo="📊 Cronograma"
                        descricao="Gantt das OS do projeto, do início ao prazo. As datas mudam no formulário da OS."
                        acao={(
                            <button
                                type="button"
                                className="vital-btn vital-btn-secondary"
                                onClick={() => onNavigate?.(`${ROUTE_PATHS['kanban-os']}?projetoId=${projeto.id}`)}
                            >
                                🗂️ Kanban do projeto
                            </button>
                        )}
                    >
                        <FiltrosOs valor={filtrosGantt} onMudar={setFiltrosGantt} situacoes={situacoes} tags={tags} />
                        {ordensDoGantt.length === 0
                            ? <p className="cel-sub">Nenhuma OS do projeto passa nos filtros.</p>
                            : <GanttOs ordens={ordensDoGantt} onAbrir={abrirOs} />}
                    </SecaoCard>
                )}

                {osAberta && (
                    <OsModal
                        osId={osAberta.osId}
                        novaNoProjeto={osAberta.osId ? undefined : { projetoId: projeto.id, linhaDoTempoId: osAberta.linhaDoTempoId }}
                        onFechar={() => setOsAberta(null)}
                        onAlterada={() => { carregar(); setVersaoLinha(v => v + 1); }}
                    />
                )}
                {osParaDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar OS"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={processando}
                        onConfirmar={confirmarDesativarOs}
                        onCancelar={() => setOsParaDesativar(null)}
                    >
                        Deseja desativar a OS <strong>#{osParaDesativar.id} — {osParaDesativar.titulo}</strong>? O histórico é preservado.
                    </ConfirmacaoModal>
                )}
                {desativarProjeto && (
                    <ConfirmacaoModal
                        titulo="Desativar projeto"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={processando}
                        onConfirmar={confirmarDesativarProjeto}
                        onCancelar={() => setDesativarProjeto(false)}
                    >
                        Deseja desativar o projeto <strong>nº {projeto.id} — {projeto.titulo}</strong>? As OS precisam estar desativadas antes.
                    </ConfirmacaoModal>
                )}
            </>
        );
    };

    return (
        <MainLayout currentView="detalhe-projeto" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1360px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Projetos • Nº {projetoId}</span>
                        <h1 className="welcome-title">{projeto ? projeto.titulo : `Projeto nº ${projetoId}`}</h1>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" className="vital-btn vital-btn-ghost" onClick={() => onNavigate?.('projetos')}>
                            ← Projetos
                        </button>
                        {projeto && pode(user, 'PROJETO', 'editar') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-secondary"
                                onClick={() => onNavigate?.(montarCaminho('editar-projeto', { id: projeto.id }))}
                            >
                                ✏️ Editar
                            </button>
                        )}
                        {projeto && pode(user, 'PROJETO', 'excluir') && (
                            <button type="button" className="vital-btn vital-btn-danger-soft" onClick={() => setDesativarProjeto(true)}>
                                🗑️ Desativar
                            </button>
                        )}
                    </div>
                </header>

                {feedback && (
                    <Alert type={feedback.type} onClose={() => setFeedback(null)}>
                        {feedback.message}
                    </Alert>
                )}

                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default DetalheProjeto;
