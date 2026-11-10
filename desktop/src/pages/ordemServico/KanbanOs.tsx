import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoTextarea } from '../../components/ui/form/Campos';
import { Modal } from '../../components/ui/Modal';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import type { ISituacao } from '../../services/catalogos.service';
import {
    LIMITE_VISOES,
    osAlterarSituacao,
    osBuscarParaVisao,
    OrdemServicoResponse,
    progressoChecklist,
} from '../../services/ordensServico.service';
import { pode } from '../../services/permissoes.service';
import { projetoBuscarTodos } from '../../services/projetos.service';
import { FiltrosOs } from './components/FiltrosOs';
import { estiloCor, PrazoBadge, TagsOs } from './components/OsBadges';
import { OsDetalhesModal } from './components/OsDetalhesModal';
import { useCatalogosVisao } from './hooks/useCatalogosVisao';
import { exigeRessalva, participaDaOs, situacoesPermitidas } from './os.situacao';
import { CLASSE_CATEGORIA, FILTROS_VAZIOS, FiltrosVisao, filtrosParaApi, vencidaAberta } from './os.visao';

interface KanbanOsProps {
    onNavigate?: (view: string) => void;
}

interface Coluna {
    chave: string;
    situacao: ISituacao | null;
    ordens: OrdemServicoResponse[];
}

interface Movimento {
    os: OrdemServicoResponse;
    destino: ISituacao;
}

const LIMITE_RESSALVA = 500;
const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Kanban por situação. Arrastar um cartão muda a situação pela mesma rota da ficha (`PUT /os/:id/situacao`):
 * só o revisor conclui, a partir de Em revisão, e a devolução para Em andamento pede ressalva (regra 7).
 * As colunas proibidas para o cartão em movimento ficam apagadas; a regra final é do backend.
 */
export const KanbanOs: React.FC<KanbanOsProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeEditarOs = pode(user, 'OS', 'editar');
    const [parametros] = useSearchParams();
    const { situacoes, tags, usuarios } = useCatalogosVisao();
    const [projetos, setProjetos] = useState<{ id: number; titulo: string }[]>([]);

    const [filtros, setFiltros] = useState<FiltrosVisao>(() => ({
        ...FILTROS_VAZIOS,
        projetoId: Number(parametros.get('projetoId')) || null,
    }));
    const [mostrarConcluidas, setMostrarConcluidas] = useState(false);
    const [ordens, setOrdens] = useState<OrdemServicoResponse[]>([]);
    const [total, setTotal] = useState(0);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const [arrastando, setArrastando] = useState<OrdemServicoResponse | null>(null);
    const [sobre, setSobre] = useState<string | null>(null);
    const [pendente, setPendente] = useState<Movimento | null>(null);
    const [ressalva, setRessalva] = useState('');
    const [movendo, setMovendo] = useState(false);
    const [osDetalhes, setOsDetalhes] = useState<OrdemServicoResponse | null>(null);

    useEffect(() => {
        if (!pode(user, 'PROJETO', 'ver')) return;
        projetoBuscarTodos(1, 100)
            .then(({ projetos: lista }) => setProjetos(lista.map(p => ({ id: p.id, titulo: p.titulo }))))
            .catch(() => setProjetos([]));
    }, [user]);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro(null);
        try {
            const resultado = await osBuscarParaVisao({ ...filtrosParaApi(filtros), abertas: !mostrarConcluidas });
            setOrdens(resultado.ordensDeServico);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [filtros, mostrarConcluidas]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const colunas = useMemo<Coluna[]>(() => {
        // Situação desativada que ainda tem OS ganha coluna, para a OS não sumir do quadro
        const conhecidas = new Set(situacoes.map(s => s.id));
        const extras = ordens
            .map(os => os.situacao)
            .filter((s): s is ISituacao => Boolean(s && !conhecidas.has(s.id)))
            .filter((s, i, lista) => lista.findIndex(outra => outra.id === s.id) === i);
        const visiveis = [...situacoes, ...extras].filter(s =>
            (mostrarConcluidas || s.categoria.codigo !== 'CONCLUIDA') &&
            (!filtros.situacaoIds.length || filtros.situacaoIds.includes(s.id)));
        const semSituacao = ordens.filter(os => os.situacaoId === null);
        return [
            ...(semSituacao.length ? [{ chave: 'sem', situacao: null, ordens: semSituacao }] : []),
            ...visiveis.map(s => ({ chave: String(s.id), situacao: s, ordens: ordens.filter(os => os.situacaoId === s.id) })),
        ];
    }, [ordens, situacoes, mostrarConcluidas, filtros.situacaoIds]);

    const permitidas = useMemo(
        () => new Set(arrastando ? situacoesPermitidas(arrastando, situacoes, user?.id).map(s => s.id) : []),
        [arrastando, situacoes, user?.id],
    );

    const aplicar = async ({ os, destino }: Movimento, textoRessalva?: string) => {
        setMovendo(true);
        try {
            await osAlterarSituacao(os.id, destino.id, textoRessalva);
            setFeedback({ type: 'success', message: `OS #${os.id} movida para ${destino.nome}.` });
            setPendente(null);
            setRessalva('');
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setMovendo(false);
        }
    };

    const soltar = (coluna: Coluna) => {
        const os = arrastando;
        setArrastando(null);
        setSobre(null);
        if (!os || !coluna.situacao || !permitidas.has(coluna.situacao.id)) return;
        const movimento = { os, destino: coluna.situacao };
        if (exigeRessalva(os, coluna.situacao)) setPendente(movimento);
        else aplicar(movimento);
    };

    const classeColuna = (coluna: Coluna) => {
        const classes = ['kanban-coluna'];
        if (coluna.situacao) classes.push(CLASSE_CATEGORIA[coluna.situacao.categoria.codigo]);
        if (arrastando) {
            const aceita = coluna.situacao !== null && permitidas.has(coluna.situacao.id);
            classes.push(aceita ? 'is-permitida' : 'is-bloqueada');
            if (aceita && sobre === coluna.chave) classes.push('is-sobre');
        }
        return classes.join(' ');
    };

    const renderCartao = (os: OrdemServicoResponse) => {
        const movel = participaDaOs(os, user?.id, podeEditarOs);
        const { feitos, total: totalItens } = progressoChecklist(os);
        const classes = ['kanban-cartao', movel && 'is-movel', vencidaAberta(os) && 'is-vencida', arrastando?.id === os.id && 'is-arrastando']
            .filter(Boolean).join(' ');
        return (
            <li
                key={os.id}
                className={classes}
                draggable={movel && !movendo}
                onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(os.id));
                    setArrastando(os);
                }}
                onDragEnd={() => { setArrastando(null); setSobre(null); }}
            >
                <button type="button" className="kanban-cartao-abrir" onClick={() => setOsDetalhes(os)} title="Abrir a ficha da OS">
                    <span className="cel-principal">#{os.id} {os.titulo}</span>
                    {os.projeto && <span className="cel-sub">Projeto nº {os.projeto.id} — {os.projeto.titulo}</span>}
                </button>
                <TagsOs tags={os.tags} />
                <div className="kanban-cartao-rodape">
                    <PrazoBadge os={os} />
                    {totalItens > 0 && <span className="cel-sub">✅ {feitos}/{totalItens}</span>}
                </div>
                <div className="cel-sub">Resp: {os.responsavel.username} · Rev: {os.revisor.username}</div>
            </li>
        );
    };

    const renderQuadro = () => {
        if (carregando && ordens.length === 0) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando o quadro...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar as OS</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        return (
            <div className="kanban">
                {colunas.map(coluna => (
                    <section
                        key={coluna.chave}
                        className={classeColuna(coluna)}
                        style={estiloCor('--coluna-cor', coluna.situacao?.cor)}
                        aria-label={coluna.situacao?.nome ?? 'Sem situação'}
                        onDragOver={e => {
                            if (coluna.situacao && permitidas.has(coluna.situacao.id)) {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (sobre !== coluna.chave) setSobre(coluna.chave);
                            }
                        }}
                        onDragLeave={() => setSobre(atual => (atual === coluna.chave ? null : atual))}
                        onDrop={e => { e.preventDefault(); soltar(coluna); }}
                    >
                        <header className="kanban-coluna-cabecalho">
                            <span className="kanban-coluna-titulo">{coluna.situacao?.nome ?? 'Sem situação'}</span>
                            <span className="kanban-coluna-categoria">{coluna.situacao?.categoria.nome ?? '—'} · {coluna.ordens.length}</span>
                        </header>
                        <ul className="kanban-cartoes">
                            {coluna.ordens.length === 0 && <li className="kanban-vazia">Nenhuma OS</li>}
                            {coluna.ordens.map(renderCartao)}
                        </ul>
                    </section>
                ))}
            </div>
        );
    };

    return (
        <MainLayout currentView="kanban-os" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1600px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Kanban</span>
                        <h1 className="welcome-title">Kanban das OS</h1>
                        <p className="welcome-subtitle">
                            Arraste o cartão para mudar a situação. Só o revisor conclui, a partir de Em revisão.
                        </p>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" onClick={carregar} disabled={carregando} className="vital-btn vital-btn-secondary">🔄 Atualizar</button>
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <FiltrosOs
                    valor={filtros}
                    onMudar={setFiltros}
                    situacoes={situacoes}
                    tags={tags}
                    usuarios={usuarios}
                    projetos={projetos.length ? projetos : undefined}
                    extra={(
                        <label className="checkbox-label">
                            <input type="checkbox" checked={mostrarConcluidas} onChange={e => setMostrarConcluidas(e.target.checked)} />
                            Mostrar concluídas
                        </label>
                    )}
                />

                {total > ordens.length && (
                    <p className="cliente-busca-dica">
                        Mostrando as {ordens.length} primeiras de {total} OS (limite de {LIMITE_VISOES}). Filtre por projeto ou usuário.
                    </p>
                )}

                {renderQuadro()}

                {pendente && (
                    <Modal
                        titulo={`Devolver OS #${pendente.os.id}`}
                        larguraMaxima="520px"
                        onFechar={() => { setPendente(null); setRessalva(''); }}
                        bloqueado={movendo}
                        acoes={(
                            <>
                                <button type="button" className="vital-btn vital-btn-ghost" onClick={() => { setPendente(null); setRessalva(''); }} disabled={movendo}>
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    className="vital-btn vital-btn-primary"
                                    onClick={() => aplicar(pendente, ressalva)}
                                    disabled={movendo || !ressalva.trim()}
                                >
                                    {movendo ? 'Salvando...' : `Devolver para ${pendente.destino.nome}`}
                                </button>
                            </>
                        )}
                    >
                        <p>
                            A OS <strong>{pendente.os.titulo}</strong> sai da revisão e volta para <strong>{pendente.destino.nome}</strong>.
                            Escreva o que precisa ser corrigido.
                        </p>
                        <CampoTextarea
                            label="Ressalva *"
                            largo
                            maxLength={LIMITE_RESSALVA}
                            value={ressalva}
                            placeholder="O que precisa ser corrigido antes de nova revisão"
                            onChange={e => setRessalva(e.target.value)}
                            disabled={movendo}
                            autoFocus
                        />
                    </Modal>
                )}

                {osDetalhes && (
                    <OsDetalhesModal
                        os={osDetalhes}
                        onFechar={() => setOsDetalhes(null)}
                        onAlterada={carregar}
                        onEditar={podeEditarOs ? os => onNavigate?.(montarCaminho('editar-os', { id: os.id })) : undefined}
                    />
                )}
            </div>
        </MainLayout>
    );
};

export default KanbanOs;
