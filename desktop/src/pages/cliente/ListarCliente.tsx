import React, { useCallback, useEffect, useMemo, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import {
    clienteBuscarPorCPF,
    clienteBuscarTodos,
    clienteDeletar,
    ClienteResponse,
    limparClienteEmEdicao,
    setClienteEmEdicaoId,
} from '../../services/clientes.service';
import { ApiError } from '../../services/api';
import { somenteDigitos } from '../../utils/formatters';
import { ClienteTabela, ehClientePJ, nomeExibicaoCliente } from './components/ClienteTabela';
import { ClienteDetalhesModal } from './components/ClienteDetalhesModal';
import { ConfirmarDesativacaoModal } from './components/ConfirmarDesativacaoModal';
import { FiltroClientes, FiltroTipo } from './components/FiltroClientes';
import { Paginacao } from '../../components/ui/Paginacao';

interface ListarClienteProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;

interface BuscaCpfState {
    carregando: boolean;
    cliente: ClienteResponse | null;
}

/** Retorna o CPF quando o termo é um CPF completo (apenas dígitos, pontos e traço) */
const cpfDoTermo = (termo: string): string | null => {
    const digitos = somenteDigitos(termo);
    return digitos.length === 11 && /^[\d.\-\s]+$/.test(termo.trim()) ? digitos : null;
};

/** Filtragem local pelos campos visíveis na listagem */
const correspondeBusca = (c: ClienteResponse, termo: string) => {
    const texto = termo.toLowerCase();
    const digitos = somenteDigitos(termo);
    const campos = [c.pf?.nome, c.email, c.pj?.razaoSocial, c.pj?.nomeFantasia, c.pf?.rg?.rg];
    const numericos = [c.pf?.cpf, c.pj?.cnpj, c.celular, c.telefone];
    return (
        campos.some(v => v?.toLowerCase().includes(texto)) ||
        (digitos !== '' && numericos.some(v => somenteDigitos(v).includes(digitos)))
    );
};

export const ListarCliente: React.FC<ListarClienteProps> = ({ onNavigate }) => {
    const [clientes, setClientes] = useState<ClienteResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [erro, setErro] = useState<string | null>(null);
    const [busca, setBusca] = useState<string>('');
    const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos');
    const [pagina, setPagina] = useState<number>(1);
    const [totalRegistros, setTotalRegistros] = useState<number>(0);
    const [buscaCpf, setBuscaCpf] = useState<BuscaCpfState | null>(null);

    const [clienteParaDesativar, setClienteParaDesativar] = useState<ClienteResponse | null>(null);
    const [desativando, setDesativando] = useState<boolean>(false);
    const [clienteDetalhes, setClienteDetalhes] = useState<ClienteResponse | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const carregarClientes = useCallback(async (page: number) => {
        setLoading(true);
        setErro(null);
        try {
            const data = await clienteBuscarTodos(page, TAMANHO_PAGINA);
            setClientes(data.clientes || []);
            setTotalRegistros(data.total || 0);
        } catch (err) {
            console.error('Erro ao buscar clientes:', err);
            setErro(err instanceof ApiError
                ? err.message
                : 'Não foi possível carregar a lista de clientes do backend (verifique se a API está ativa na porta 3001).');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregarClientes(pagina);
    }, [pagina, carregarClientes]);

    // CPF completo: busca em toda a base via GET /cliente/cpf/:cpf (com debounce)
    const cpfBusca = cpfDoTermo(busca);
    useEffect(() => {
        if (!cpfBusca) {
            setBuscaCpf(null);
            return;
        }
        let ativo = true;
        setBuscaCpf({ carregando: true, cliente: null });
        const timer = setTimeout(() => {
            clienteBuscarPorCPF(cpfBusca)
                .then(cliente => ativo && setBuscaCpf({ carregando: false, cliente }))
                .catch(() => ativo && setBuscaCpf({ carregando: false, cliente: null }));
        }, 400);
        return () => {
            ativo = false;
            clearTimeout(timer);
        };
    }, [cpfBusca]);

    // Base exibida: resultado da busca por CPF, ou a página atual filtrada pelo termo
    const clientesBuscados = useMemo(() => {
        if (buscaCpf?.cliente) return [buscaCpf.cliente];
        const termo = busca.trim();
        return termo ? clientes.filter(c => correspondeBusca(c, termo)) : clientes;
    }, [clientes, busca, buscaCpf]);

    const clientesFiltrados = useMemo(() => clientesBuscados.filter(c =>
        filtroTipo === 'todos' || (filtroTipo === 'pj') === ehClientePJ(c)
    ), [clientesBuscados, filtroTipo]);

    const totalPF = clientesBuscados.filter(c => !ehClientePJ(c)).length;
    const contagens: Record<FiltroTipo, number> = {
        todos: busca.trim() ? clientesBuscados.length : totalRegistros,
        pf: totalPF,
        pj: clientesBuscados.length - totalPF,
    };

    const totalPaginas = Math.ceil(totalRegistros / TAMANHO_PAGINA) || 1;

    const dicaBusca = (() => {
        if (buscaCpf?.carregando) return 'Buscando CPF em todos os clientes cadastrados...';
        if (buscaCpf?.cliente) return 'Cliente localizado pelo CPF em toda a base.';
        if (cpfBusca) return `Nenhum cliente com este CPF na base. Exibindo resultados dos ${clientes.length} clientes desta página.`;
        if (busca.trim()) return `Filtrando os ${clientes.length} clientes desta página. Digite o CPF completo para buscar em todos os clientes.`;
        if (totalPaginas > 1) return 'Os filtros Pessoa Física / Jurídica consideram apenas os clientes desta página.';
        return undefined;
    })();

    const handleNovoCliente = () => {
        limparClienteEmEdicao();
        onNavigate?.('cadastrar-cliente');
    };

    const handleEditarCliente = (cliente: ClienteResponse) => {
        setClienteEmEdicaoId(cliente.id);
        onNavigate?.('cadastrar-cliente');
    };

    const handleConfirmarDesativacao = async () => {
        if (!clienteParaDesativar) return;

        setDesativando(true);
        try {
            await clienteDeletar(clienteParaDesativar.id);
            setFeedback({
                type: 'success',
                message: `Cliente "${nomeExibicaoCliente(clienteParaDesativar)}" desativado com sucesso!`,
            });
            setClienteParaDesativar(null);
            if (buscaCpf?.cliente?.id === clienteParaDesativar.id) setBusca('');

            // Último item da página: volta uma página (o efeito de `pagina` recarrega)
            if (clientes.length === 1 && pagina > 1) {
                setPagina(p => p - 1);
            } else {
                await carregarClientes(pagina);
            }
        } catch (err) {
            setFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Erro ao desativar cliente.' });
        } finally {
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Sincronizando clientes com o backend...</p>
                </div>
            );
        }

        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Erro na Conexão com a API</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={() => carregarClientes(pagina)} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }

        if (clientesFiltrados.length === 0) {
            const filtrando = Boolean(busca) || filtroTipo !== 'todos';
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">👥</div>
                    <h3>Nenhum cliente localizado</h3>
                    <p>
                        {busca
                            ? `Nenhum resultado corresponde à busca "${busca}".`
                            : filtrando
                                ? 'Nenhum cliente deste tipo nesta página.'
                                : 'Ainda não existem clientes ativos cadastrados.'}
                    </p>
                    {filtrando ? (
                        <button
                            type="button"
                            className="vital-btn vital-btn-secondary"
                            onClick={() => { setBusca(''); setFiltroTipo('todos'); }}
                        >
                            Limpar Filtro
                        </button>
                    ) : (
                        <button type="button" onClick={handleNovoCliente} className="vital-btn vital-btn-primary">
                            + Cadastrar Primeiro Cliente
                        </button>
                    )}
                </div>
            );
        }

        return (
            <ClienteTabela
                clientes={clientesFiltrados}
                onDetalhes={setClienteDetalhes}
                onEditar={handleEditarCliente}
                onDesativar={setClienteParaDesativar}
            />
        );
    };

    return (
        <MainLayout currentView="clientes" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1280px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Clientes do Escritório • Gestão Central</span>
                        <h1 className="welcome-title">Listagem Geral de Clientes</h1>
                        <p className="welcome-subtitle">
                            Visualização detalhada de Pessoas Físicas, Empresas (Pessoa Jurídica) e Imóveis cadastrados
                        </p>
                    </div>

                    <div className="cliente-header-acoes">
                        <button
                            type="button"
                            onClick={() => carregarClientes(pagina)}
                            disabled={loading}
                            className="vital-btn vital-btn-secondary"
                            title="Atualizar lista"
                        >
                            🔄 Atualizar
                        </button>
                        <button type="button" onClick={handleNovoCliente} className="vital-btn vital-btn-primary">
                            + Cadastrar Novo Cliente
                        </button>
                    </div>
                </header>

                {feedback && (
                    <Alert type={feedback.type} onClose={() => setFeedback(null)}>
                        {feedback.message}
                    </Alert>
                )}

                <FiltroClientes
                    busca={busca}
                    onBuscaChange={setBusca}
                    filtroTipo={filtroTipo}
                    onFiltroTipoChange={setFiltroTipo}
                    contagens={contagens}
                    dica={dicaBusca}
                />

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}

                    {!loading && !erro && !buscaCpf?.cliente && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={totalRegistros}
                            rotuloRegistros="clientes cadastrados"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {clienteDetalhes && (
                    <ClienteDetalhesModal
                        cliente={clienteDetalhes}
                        onFechar={() => setClienteDetalhes(null)}
                        onEditar={c => {
                            setClienteDetalhes(null);
                            handleEditarCliente(c);
                        }}
                    />
                )}

                {clienteParaDesativar && (
                    <ConfirmarDesativacaoModal
                        cliente={clienteParaDesativar}
                        desativando={desativando}
                        onConfirmar={handleConfirmarDesativacao}
                        onCancelar={() => setClienteParaDesativar(null)}
                    />
                )}
            </div>
        </MainLayout>
    );
};

export default ListarCliente;
