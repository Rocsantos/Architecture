import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Modal } from '../../components/ui/Modal';
import { Paginacao } from '../../components/ui/Paginacao';
import { montarCaminho } from '../../routes/paths';
import { ITipoServicoResumo, IUsuarioResumo, tiposServicoListar, usuariosListar } from '../../services/catalogos.service';
import { nomeClienteProjeto, projetoBuscarTodos, ProjetoResumo } from '../../services/projetos.service';
import { ClienteSelecionado } from '../ordemServico/clienteSelecionado';
import { SeletorCliente } from '../ordemServico/components/SeletorCliente';

interface ListarProjetoProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;
const ESPERA_BUSCA_MS = 400;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const ListarProjeto: React.FC<ListarProjetoProps> = ({ onNavigate }) => {
    const [projetos, setProjetos] = useState<ProjetoResumo[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);

    // Filtros aplicados no backend: título, tipo de serviço, usuário e cliente
    const [tipos, setTipos] = useState<ITipoServicoResumo[]>([]);
    const [usuarios, setUsuarios] = useState<IUsuarioResumo[]>([]);
    const [busca, setBusca] = useState('');
    const [titulo, setTitulo] = useState('');
    const [tipoServicoId, setTipoServicoId] = useState<number | null>(null);
    const [usuarioId, setUsuarioId] = useState('');
    const [cliente, setCliente] = useState<ClienteSelecionado | null>(null);
    const [escolhendoCliente, setEscolhendoCliente] = useState(false);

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
            const resultado = await projetoBuscarTodos(pagina, TAMANHO_PAGINA, {
                titulo,
                tipoServicoId: tipoServicoId ?? undefined,
                usuarioId: usuarioId || undefined,
                clienteId: cliente?.id,
            });
            setProjetos(resultado.projetos);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, [pagina, titulo, tipoServicoId, usuarioId, cliente]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    useEffect(() => {
        tiposServicoListar().then(setTipos).catch(() => setTipos([]));
        usuariosListar().then(setUsuarios).catch(() => setUsuarios([]));
    }, []);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;
    const filtrando = Boolean(titulo) || tipoServicoId !== null || Boolean(usuarioId) || cliente !== null;

    const filtrarCliente = (escolhido: ClienteSelecionado | null) => {
        setCliente(escolhido);
        setPagina(1);
        setEscolhendoCliente(false);
    };

    const limparFiltros = () => {
        setBusca('');
        setTipoServicoId(null);
        setUsuarioId('');
        filtrarCliente(null);
    };

    const abrir = (projeto: ProjetoResumo) => onNavigate?.(montarCaminho('detalhe-projeto', { id: projeto.id }));

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando projetos...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os projetos</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (projetos.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🏗️</div>
                    <h3>Nenhum projeto encontrado</h3>
                    <p>
                        {filtrando
                            ? 'Nenhum projeto corresponde aos filtros.'
                            : 'O projeto nasce de um contrato assinado: abra o contrato e use "Criar projeto".'}
                    </p>
                    {filtrando ? (
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={limparFiltros}>Limpar Filtros</button>
                    ) : (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('contratos')}>Ver Contratos</button>
                    )}
                </div>
            );
        }
        return (
            <div style={{ overflowX: 'auto' }}>
                <table className="cliente-tabela">
                    <thead>
                        <tr>
                            <th>Projeto</th>
                            <th>Cliente e imóvel</th>
                            <th>Serviços</th>
                            <th>OS</th>
                            <th className="col-acoes">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {projetos.map(projeto => (
                            <tr key={projeto.id}>
                                <td>
                                    <div className="cel-principal">nº {projeto.id} — {projeto.titulo}</div>
                                    <div className="cel-sub">Contrato nº {projeto.contrato.id}</div>
                                </td>
                                <td>
                                    <div className="cel-texto">{nomeClienteProjeto(projeto)}</div>
                                    <div className="cel-sub texto-truncado">
                                        {projeto.contrato.imovel.endereco.logradouro}, {projeto.contrato.imovel.endereco.numero} — {projeto.contrato.imovel.endereco.cidade}/{projeto.contrato.imovel.endereco.estado}
                                    </div>
                                </td>
                                <td>
                                    {projeto.contrato.tiposServico.map(t => (
                                        <span key={t.tipoServicoId} className="badge-tipo contrato-servico">{t.tipoServico.titulo}</span>
                                    ))}
                                </td>
                                <td className="cel-texto">{projeto._count.ordensDeServico}</td>
                                <td className="col-acoes">
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={() => abrir(projeto)}>
                                        Abrir
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <MainLayout currentView="projetos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1360px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos</span>
                        <h1 className="welcome-title">Projetos</h1>
                        <p className="welcome-subtitle">Cada projeto nasce de um contrato assinado e reúne as OS dele</p>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" onClick={carregar} disabled={loading} className="vital-btn vital-btn-secondary" title="Atualizar lista">
                            🔄 Atualizar
                        </button>
                    </div>
                </header>

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar pelo título do projeto..."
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
                            onChange={e => { setTipoServicoId(e.target.value ? Number(e.target.value) : null); setPagina(1); }}
                            aria-label="Filtrar por tipo de serviço"
                        >
                            <option value="">Todos os tipos de serviço</option>
                            {tipos.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                        </select>
                        <select
                            className="vital-input sem-icone"
                            value={usuarioId}
                            onChange={e => { setUsuarioId(e.target.value); setPagina(1); }}
                            aria-label="Filtrar por responsável ou revisor"
                        >
                            <option value="">Toda a equipe</option>
                            {usuarios.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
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
                            rotuloRegistros="projetos"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {escolhendoCliente && (
                    <Modal titulo="Filtrar por cliente" larguraMaxima="720px" onFechar={() => setEscolhendoCliente(false)}>
                        <SeletorCliente selecionado={null} onSelecionar={filtrarCliente} />
                    </Modal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarProjeto;
