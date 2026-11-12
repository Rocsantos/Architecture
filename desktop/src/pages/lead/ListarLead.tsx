import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Paginacao } from '../../components/ui/Paginacao';
import { useAuth } from '../../services/auth.context';
import { nomeDoCliente } from '../../services/clientes.service';
import { IMeioContato, leadAtualizar, leadBuscarMeiosContato, leadBuscarTodos, leadDeletar, LeadFiltro, LeadResponse } from '../../services/leads.service';
import { pode } from '../../services/permissoes.service';
import { formatarDataBR, formatarDataCalendario, formatarTelefone, hojeInputDate } from '../../utils/formatters';
import { ConverterLeadModal } from './components/ConverterLeadModal';
import { LeadModal } from './components/LeadModal';
import { diasSemContato, limiteSemContato, OPCOES_SEM_CONTATO } from './lead.form';

interface ListarLeadProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 20;
const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

type Feedback = { type: 'success' | 'error' | 'warning'; message: string };

/** Classe do selo de tempo sem contato: em dia, atenção (8 a 30 dias) e parado (mais de 30) */
const seloSemContato = (dias: number) => (dias <= 7 ? 'is-recente' : dias <= 30 ? 'is-atencao' : 'is-parado');

const rotuloSemContato = (dias: number) => (dias <= 0 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`);

/** Leads (ADR 010): interessados que ainda não são clientes, do mais tempo sem contato para o mais recente */
export const ListarLead: React.FC<ListarLeadProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'LEAD', 'criar');
    const podeEditar = pode(user, 'LEAD', 'editar');
    const podeExcluir = pode(user, 'LEAD', 'excluir');
    const podeConverter = pode(user, 'CLIENTE', 'criar');

    const [leads, setLeads] = useState<LeadResponse[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [meios, setMeios] = useState<IMeioContato[]>([]);
    const [busca, setBusca] = useState('');
    const [meioContatoId, setMeioContatoId] = useState('');
    const [semContatoDias, setSemContatoDias] = useState('');
    const [criadoDe, setCriadoDe] = useState('');
    const [criadoAte, setCriadoAte] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [editando, setEditando] = useState<LeadResponse | 'novo' | null>(null);
    const [convertendo, setConvertendo] = useState<LeadResponse | null>(null);
    const [paraDesativar, setParaDesativar] = useState<LeadResponse | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [registrandoId, setRegistrandoId] = useState<number | null>(null);

    useEffect(() => {
        leadBuscarMeiosContato().then(setMeios).catch(err => setFeedback({ type: 'error', message: mensagemDe(err) }));
    }, []);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro(null);
        const filtros: LeadFiltro = {
            busca: busca.trim() || undefined,
            meioContatoId: meioContatoId ? Number(meioContatoId) : undefined,
            criadoDe: criadoDe || undefined,
            criadoAte: criadoAte || undefined,
            ultimoContatoAte: semContatoDias ? limiteSemContato(Number(semContatoDias)) : undefined,
        };
        try {
            const resultado = await leadBuscarTodos(pagina, TAMANHO_PAGINA, filtros);
            setLeads(resultado.leads);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [pagina, busca, meioContatoId, semContatoDias, criadoDe, criadoAte]);

    useEffect(() => {
        // A busca por texto espera o usuário parar de digitar
        const timer = setTimeout(carregar, 300);
        return () => clearTimeout(timer);
    }, [carregar]);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;
    const filtrando = Boolean(busca.trim() || meioContatoId || semContatoDias || criadoDe || criadoAte);

    /** Muda um filtro e volta para a primeira página */
    const filtrar = (definir: (valor: string) => void) => (valor: string) => {
        definir(valor);
        setPagina(1);
    };

    const limparFiltros = () => {
        setBusca('');
        setMeioContatoId('');
        setSemContatoDias('');
        setCriadoDe('');
        setCriadoAte('');
        setPagina(1);
    };

    const registrarContatoHoje = async (lead: LeadResponse) => {
        setRegistrandoId(lead.id);
        try {
            await leadAtualizar(lead.id, { ultimoContatoEm: hojeInputDate() });
            setFeedback({ type: 'success', message: `Contato com ${lead.nome} registrado hoje.` });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setRegistrandoId(null);
        }
    };

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setDesativando(true);
        try {
            await leadDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Lead "${paraDesativar.nome}" desativado.` });
            if (leads.length === 1 && pagina > 1) setPagina(p => p - 1);
            else await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setParaDesativar(null);
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (carregando && leads.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando leads...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os leads</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (leads.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🧲</div>
                    <h3>{filtrando ? 'Nenhum lead com esses filtros' : 'Nenhum lead em aberto'}</h3>
                    {podeCriar && !filtrando && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('novo')}>+ Novo lead</button>
                    )}
                </div>
            );
        }
        return (
            <div style={{ overflowX: 'auto' }}>
                <table className="cliente-tabela">
                    <thead>
                        <tr>
                            <th>Lead</th>
                            <th>Contato</th>
                            <th>Canal</th>
                            <th>Último contato</th>
                            <th>Cadastrado em</th>
                            <th className="col-acoes">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {leads.map(lead => {
                            const dias = diasSemContato(lead);
                            return (
                                <tr key={lead.id}>
                                    <td><div className="cel-principal">{lead.nome}</div></td>
                                    <td>
                                        {lead.email && <div className="cel-texto">{lead.email}</div>}
                                        {lead.celular && <div className="cel-sub">📱 {formatarTelefone(lead.celular)}</div>}
                                    </td>
                                    <td><span className="badge-tipo">{lead.meioContato.nome}</span></td>
                                    <td>
                                        <div className="cel-texto">{formatarDataCalendario(lead.ultimoContatoEm)}</div>
                                        <span className={`selo-sem-contato ${seloSemContato(dias)}`}>{rotuloSemContato(dias)}</span>
                                    </td>
                                    <td className="cel-sub">{formatarDataBR(lead.criadoEm)}</td>
                                    <td className="col-acoes">
                                        <div className="cel-acoes">
                                            {podeEditar && (
                                                <button
                                                    type="button"
                                                    className="vital-btn vital-btn-sm vital-btn-secondary"
                                                    onClick={() => registrarContatoHoje(lead)}
                                                    disabled={registrandoId === lead.id || dias <= 0}
                                                    title="Registrar que o escritório falou com o lead hoje"
                                                >
                                                    📞 Contatei hoje
                                                </button>
                                            )}
                                            {podeConverter && (
                                                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={() => setConvertendo(lead)}>
                                                    ➜ Virar cliente
                                                </button>
                                            )}
                                            {podeEditar && (
                                                <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setEditando(lead)}>
                                                    ✏️ Editar
                                                </button>
                                            )}
                                            {podeExcluir && (
                                                <button
                                                    type="button"
                                                    className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                                    onClick={() => setParaDesativar(lead)}
                                                    title="Desativar lead"
                                                >
                                                    🗑️
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <MainLayout currentView="leads" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1200px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Módulo de Clientes • Leads</span>
                        <h1 className="welcome-title">Leads</h1>
                        <p className="welcome-subtitle">Interessados que ainda não são clientes, do mais tempo sem contato para o mais recente</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('novo')}>+ Novo lead</button>
                        )}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar por nome, e-mail ou celular..."
                            value={busca}
                            onChange={e => filtrar(setBusca)(e.target.value)}
                        />
                        <span className="cliente-busca-icone">🔍</span>
                        {busca && (
                            <button type="button" className="cliente-busca-limpar" onClick={() => filtrar(setBusca)('')} aria-label="Limpar busca">
                                ✕
                            </button>
                        )}
                    </div>
                    <div className="filtros-os">
                        <select
                            className="vital-input sem-icone"
                            value={meioContatoId}
                            onChange={e => filtrar(setMeioContatoId)(e.target.value)}
                            aria-label="Filtrar pelo canal de origem"
                        >
                            <option value="">Todos os canais</option>
                            {meios.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                        </select>
                        <select
                            className="vital-input sem-icone"
                            value={semContatoDias}
                            onChange={e => filtrar(setSemContatoDias)(e.target.value)}
                            aria-label="Filtrar por tempo sem contato"
                        >
                            <option value="">Qualquer último contato</option>
                            {OPCOES_SEM_CONTATO.map(d => <option key={d} value={d}>Sem contato há {d} dias ou mais</option>)}
                        </select>
                        <label className="filtro-periodo">
                            Cadastrado de
                            <input type="date" className="vital-input sem-icone" value={criadoDe} max={criadoAte || undefined}
                                onChange={e => filtrar(setCriadoDe)(e.target.value)} />
                        </label>
                        <label className="filtro-periodo">
                            até
                            <input type="date" className="vital-input sem-icone" value={criadoAte} min={criadoDe || undefined}
                                onChange={e => filtrar(setCriadoAte)(e.target.value)} />
                        </label>
                        {filtrando && (
                            <button type="button" className="vital-btn vital-btn-ghost" onClick={limparFiltros}>Limpar filtros</button>
                        )}
                    </div>
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}
                    {!erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={total}
                            rotuloRegistros="leads em aberto"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {editando && (
                    <LeadModal
                        lead={editando === 'novo' ? null : editando}
                        meios={meios}
                        onFechar={() => setEditando(null)}
                        onSalvo={salvo => {
                            setFeedback({ type: 'success', message: editando === 'novo' ? `Lead "${salvo.nome}" cadastrado.` : `Lead "${salvo.nome}" atualizado.` });
                            setEditando(null);
                            carregar();
                        }}
                    />
                )}
                {convertendo && (
                    <ConverterLeadModal
                        lead={convertendo}
                        onFechar={() => setConvertendo(null)}
                        onConvertido={(cliente, avisos) => {
                            const texto = `Lead "${convertendo.nome}" virou o cliente #${cliente.id} (${nomeDoCliente(cliente)})`;
                            setFeedback(avisos.length
                                ? { type: 'warning', message: `${texto}, mas: ${avisos.join('; ')}` }
                                : { type: 'success', message: `${texto}.` });
                            setConvertendo(null);
                            carregar();
                        }}
                    />
                )}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar lead"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Tem certeza que deseja desativar o lead <strong>{paraDesativar.nome}</strong>?
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarLead;
