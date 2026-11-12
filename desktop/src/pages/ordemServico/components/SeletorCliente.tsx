import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { clienteBuscarPorCPF, clienteBuscarTodos, ClienteResponse } from '../../../services/clientes.service';
import { correspondeBusca, cpfDoTermo } from '../../cliente/cliente.busca';
import { ClienteSelecionado, clienteParaSelecao } from '../clienteSelecionado';

const TAMANHO_LOTE = 20;

interface SeletorClienteProps {
    selecionado: ClienteSelecionado | null;
    onSelecionar: (cliente: ClienteSelecionado | null) => void;
    desabilitado?: boolean;
}

/**
 * Seleção de cliente: CPF completo busca em toda a base (GET /cliente/cpf/:cpf);
 * demais termos filtram os clientes já carregados, com paginação incremental.
 */
export const SeletorCliente: React.FC<SeletorClienteProps> = ({ selecionado, onSelecionar, desabilitado }) => {
    const [busca, setBusca] = useState('');
    const [clientes, setClientes] = useState<ClienteResponse[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(0);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [buscaCpf, setBuscaCpf] = useState<{ carregando: boolean; cliente: ClienteResponse | null } | null>(null);

    const carregarPagina = useCallback(async (proxima: number) => {
        setCarregando(true);
        setErro(null);
        try {
            const data = await clienteBuscarTodos(proxima, TAMANHO_LOTE);
            setClientes(prev => (proxima === 1 ? data.clientes : [...prev, ...data.clientes]));
            setTotal(data.total);
            setPagina(proxima);
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
        } finally {
            setCarregando(false);
        }
    }, []);

    // Carrega a primeira página apenas quando a lista for exibida
    useEffect(() => {
        if (!selecionado && pagina === 0 && !carregando && !erro) carregarPagina(1);
    }, [selecionado, pagina, carregando, erro, carregarPagina]);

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

    const resultados = useMemo(() => {
        if (buscaCpf?.cliente) return [buscaCpf.cliente];
        const termo = busca.trim();
        return termo ? clientes.filter(c => correspondeBusca(c, termo)) : clientes;
    }, [clientes, busca, buscaCpf]);

    if (selecionado) {
        return (
            <div className="seletor-cliente-selecionado">
                <div>
                    <div className="cel-principal">{selecionado.nome}</div>
                    <div className="cel-sub">
                        {selecionado.documento} • {selecionado.contato}
                        {selecionado.representante && ` • Rep: ${selecionado.representante}`}
                    </div>
                </div>
                {!desabilitado && (
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onSelecionar(null)}>
                        Trocar cliente
                    </button>
                )}
            </div>
        );
    }

    const temMais = clientes.length < total && !buscaCpf?.cliente;
    const dica = buscaCpf?.carregando
        ? 'Buscando CPF em todos os clientes cadastrados...'
        : buscaCpf?.cliente
            ? 'Cliente localizado pelo CPF em toda a base.'
            : busca.trim()
                ? `Filtrando os ${clientes.length} de ${total} clientes carregados. Digite o CPF completo para buscar em toda a base.`
                : null;

    return (
        <div className="seletor-cliente">
            <div className="cliente-busca">
                <input
                    type="text"
                    className="vital-input"
                    placeholder="Buscar cliente por nome, razão social, e-mail, CPF ou CNPJ..."
                    value={busca}
                    onChange={e => setBusca(e.target.value)}
                    disabled={desabilitado}
                />
                <span className="cliente-busca-icone">🔍</span>
                {busca && (
                    <button type="button" className="cliente-busca-limpar" onClick={() => setBusca('')} aria-label="Limpar busca">
                        ✕
                    </button>
                )}
            </div>
            {dica && <p className="cliente-busca-dica" style={{ margin: '0.4rem 0 0' }}>{dica}</p>}

            <ul className="seletor-cliente-lista">
                {resultados.map(c => {
                    const opcao = clienteParaSelecao(c);
                    return (
                        <li key={c.id}>
                            <button type="button" onClick={() => onSelecionar(opcao)} disabled={desabilitado}>
                                <span className="cel-principal">{opcao.nome}</span>
                                <span className="cel-sub">
                                    {opcao.documento} • {opcao.contato}
                                    {opcao.imoveis.length > 0 && ` • ${opcao.imoveis.length} imóvel(is)`}
                                </span>
                            </button>
                        </li>
                    );
                })}
                {!carregando && !erro && resultados.length === 0 && (
                    <li className="seletor-cliente-vazio">
                        {busca ? 'Nenhum cliente corresponde à busca.' : 'Nenhum cliente ativo cadastrado.'}
                    </li>
                )}
                {erro && (
                    <li className="seletor-cliente-vazio">
                        Falha ao carregar clientes: {erro}{' '}
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => carregarPagina(pagina + 1)}>
                            Tentar novamente
                        </button>
                    </li>
                )}
            </ul>

            {(temMais || carregando) && (
                <button
                    type="button"
                    className="vital-btn vital-btn-sm vital-btn-ghost seletor-cliente-mais"
                    onClick={() => carregarPagina(pagina + 1)}
                    disabled={carregando || desabilitado}
                >
                    {carregando ? 'Carregando...' : `Carregar mais clientes (${clientes.length} de ${total})`}
                </button>
            )}
        </div>
    );
};
