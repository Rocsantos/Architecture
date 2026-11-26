import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Modal } from '../../components/ui/Modal';
import { Paginacao } from '../../components/ui/Paginacao';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { briefingBuscarTodos, briefingDeletar, BriefingResumo, nomeDoBriefing } from '../../services/briefings.service';
import { leadBuscarTodos, type LeadResponse } from '../../services/leads.service';
import { pode } from '../../services/permissoes.service';
import { formatarDataBR } from '../../utils/formatters';
import type { ClienteSelecionado } from '../ordemServico/clienteSelecionado';
import { SeletorCliente } from '../ordemServico/components/SeletorCliente';
import { NovoBriefingModal } from './components/NovoBriefingModal';

interface ListarBriefingProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;
const ESPERA_BUSCA_MS = 400;
const LIMITE_LEADS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Briefings (ADR 016): busca no título e no nome, cliente ou lead e período da conversa */
export const ListarBriefing: React.FC<ListarBriefingProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'BRIEFING', 'criar');
    const podeExcluir = pode(user, 'BRIEFING', 'excluir');

    const [briefings, setBriefings] = useState<BriefingResumo[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    const [busca, setBusca] = useState('');
    const [termo, setTermo] = useState('');
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [escolhendoCliente, setEscolhendoCliente] = useState(false);
    const [leads, setLeads] = useState<LeadResponse[]>([]);
    const [leadId, setLeadId] = useState<number | null>(null);
    const [dataInicio, setDataInicio] = useState('');
    const [dataFim, setDataFim] = useState('');

    const [novo, setNovo] = useState(false);
    const [paraDesativar, setParaDesativar] = useState<BriefingResumo | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setTermo(busca.trim());
            setPagina(1);
        }, ESPERA_BUSCA_MS);
        return () => clearTimeout(timer);
    }, [busca]);

    useEffect(() => {
        leadBuscarTodos(1, LIMITE_LEADS).then(({ leads: lista }) => setLeads(lista)).catch(() => setLeads([]));
    }, []);

    const carregar = useCallback(async () => {
        setLoading(true);
        setErro(null);
        try {
            const resultado = await briefingBuscarTodos(pagina, TAMANHO_PAGINA, {
                busca: termo,
                clienteId: cliente?.id,
                leadId: leadId ?? undefined,
                dataInicio: dataInicio || undefined,
                dataFim: dataFim || undefined,
            });
            setBriefings(resultado.briefings);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, [pagina, termo, cliente, leadId, dataInicio, dataFim]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;
    const filtrando = Boolean(termo || cliente || leadId || dataInicio || dataFim);
    const abrir = (id: number) => onNavigate?.(montarCaminho('detalhe-briefing', { id }));

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setDesativando(true);
        try {
            await briefingDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Briefing "${paraDesativar.titulo}" desativado.` });
            setParaDesativar(null);
            if (briefings.length === 1 && pagina > 1) setPagina(p => p - 1);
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
                    <p>Carregando briefings...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os briefings</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (briefings.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🗒️</div>
                    <h3>Nenhum briefing</h3>
                    <p>{filtrando ? 'Nenhum briefing corresponde aos filtros.' : 'Faça o primeiro briefing com um cliente ou lead.'}</p>
                    {!filtrando && podeCriar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => setNovo(true)}>+ Novo Briefing</button>
                    )}
                </div>
            );
        }
        return (
            <div style={{ overflowX: 'auto' }}>
                <table className="cliente-tabela">
                    <thead>
                        <tr>
                            <th>Briefing</th>
                            <th>Cliente ou lead</th>
                            <th>Data</th>
                            <th>Contratos</th>
                            <th className="col-acoes">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {briefings.map(briefing => (
                            <tr key={briefing.id}>
                                <td>
                                    <div className="cel-principal">nº {briefing.id} — {briefing.titulo}</div>
                                    <div className="cel-sub">{briefing.modelo.titulo} · por {briefing.criadoPor.username}</div>
                                </td>
                                <td className="cel-texto">{nomeDoBriefing(briefing)}</td>
                                <td className="cel-texto">{formatarDataBR(briefing.data)}</td>
                                <td className="cel-texto">{briefing.contratos.length ? briefing.contratos.map(c => `nº ${c.id}`).join(', ') : '—'}</td>
                                <td className="col-acoes">
                                    <div className="cel-acoes">
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => abrir(briefing.id)}>
                                            Abrir
                                        </button>
                                        {podeExcluir && (
                                            <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => setParaDesativar(briefing)} title="Desativar briefing">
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
        <MainLayout currentView="briefings" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1100px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Briefing</span>
                        <h1 className="welcome-title">Briefings</h1>
                        <p className="welcome-subtitle">O que o cliente precisa, antes do contrato</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => setNovo(true)}>+ Novo Briefing</button>
                        )}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar pelo título, cliente ou lead..."
                            value={busca}
                            onChange={e => setBusca(e.target.value)}
                        />
                        <span className="cliente-busca-icone">🔍</span>
                        {busca && <button type="button" className="cliente-busca-limpar" onClick={() => setBusca('')} aria-label="Limpar busca">✕</button>}
                    </div>
                    <div className="filtros-os">
                        {cliente ? (
                            <span className="filtro-chip">
                                👤 {cliente.nome}
                                <button type="button" onClick={() => { setCliente(null); setPagina(1); }} aria-label="Remover filtro de cliente">✕</button>
                            </span>
                        ) : (
                            <button type="button" className="vital-btn vital-btn-secondary" onClick={() => setEscolhendoCliente(true)}>👤 Filtrar por cliente</button>
                        )}
                        <select
                            className="vital-input sem-icone"
                            value={leadId ?? ''}
                            onChange={e => { setLeadId(e.target.value ? Number(e.target.value) : null); setPagina(1); }}
                            aria-label="Filtrar por lead"
                        >
                            <option value="">Todos os leads</option>
                            {leads.map(l => <option key={l.id} value={l.id}>{l.nome}{l.clienteId ? ' (convertido)' : ''}</option>)}
                        </select>
                        <input type="date" className="vital-input sem-icone" value={dataInicio} aria-label="Data inicial"
                            onChange={e => { setDataInicio(e.target.value); setPagina(1); }} />
                        <input type="date" className="vital-input sem-icone" value={dataFim} aria-label="Data final"
                            onChange={e => { setDataFim(e.target.value); setPagina(1); }} />
                    </div>
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}
                    {!loading && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={total}
                            rotuloRegistros="briefings"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {escolhendoCliente && (
                    <Modal titulo="Filtrar por cliente" larguraMaxima="720px" onFechar={() => setEscolhendoCliente(false)}>
                        <SeletorCliente selecionado={null} onSelecionar={c => { setCliente(c); setPagina(1); setEscolhendoCliente(false); }} />
                    </Modal>
                )}
                {novo && <NovoBriefingModal onFechar={() => setNovo(false)} onCriado={b => abrir(b.id)} />}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar briefing"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar o briefing <strong>nº {paraDesativar.id} — {paraDesativar.titulo}</strong>? Os contratos feitos com ele continuam ligados.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarBriefing;
