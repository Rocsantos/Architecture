import React, { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { servicosService, ITipoServico } from '../../services/servicos.service';

interface CadastrarTipoServicoProps {
    onNavigate?: (view: string) => void;
}

interface AssociacaoItem {
    id: string; // ID local para key do React
    selectedOption: string; // ID do serviço existente ou '__OUTROS__'
    novoTitulo: string;
    novoDescricao: string;
}

export const CadastrarTipoServico: React.FC<CadastrarTipoServicoProps> = ({ onNavigate }) => {
    // Campos principais do Tipo de Serviço
    const [titulo, setTitulo] = useState('');
    const [descricao, setDescricao] = useState('');

    // Lista de Associações dinâmicas (0 a N)
    const [associacoes, setAssociacoes] = useState<AssociacaoItem[]>([]);

    // Lista de serviços já cadastrados para preencher o select
    const [servicosExistentes, setServicosExistentes] = useState<ITipoServico[]>([]);
    const [carregandoServicos, setCarregandoServicos] = useState(false);

    // Estados de envio e feedback
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error' | ''; message: string }>({
        type: '',
        message: '',
    });

    // Carrega os serviços existentes da API NestJS
    const carregarServicos = useCallback(async () => {
        setCarregandoServicos(true);
        try {
            const data = await servicosService.getTiposServico();
            setServicosExistentes(data);
        } catch (err) {
            setStatus({
                type: 'error',
                message: `Não foi possível carregar os tipos de serviço: ${err instanceof Error ? err.message : String(err)}`,
            });
        } finally {
            setCarregandoServicos(false);
        }
    }, []);

    useEffect(() => {
        carregarServicos();
    }, [carregarServicos]);

    // Adiciona uma nova linha de associação
    const adicionarAssociacao = () => {
        setAssociacoes(prev => [
            ...prev,
            {
                id: `assoc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                selectedOption: '',
                novoTitulo: '',
                novoDescricao: '',
            },
        ]);
    };

    // Remove uma associação
    const removerAssociacao = (id: string) => {
        setAssociacoes(prev => prev.filter(item => item.id !== id));
    };

    // Atualiza a seleção do select de uma associação
    const handleSelectChange = (id: string, value: string) => {
        setAssociacoes(prev =>
            prev.map(item =>
                item.id === id ? { ...item, selectedOption: value } : item
            )
        );
    };

    // Atualiza o novo título para itens com opção '__OUTROS__'
    const handleNovoTituloChange = (id: string, value: string) => {
        setAssociacoes(prev =>
            prev.map(item =>
                item.id === id ? { ...item, novoTitulo: value } : item
            )
        );
    };

    // Atualiza a nova descrição para itens com opção '__OUTROS__'
    const handleNovoDescricaoChange = (id: string, value: string) => {
        setAssociacoes(prev =>
            prev.map(item =>
                item.id === id ? { ...item, novoDescricao: value } : item
            )
        );
    };

    // Submissão do formulário
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatus({ type: '', message: '' });

        try {
            if (!titulo.trim()) {
                throw new Error('Por favor, informe o título do tipo de serviço.');
            }
            if (!descricao.trim()) {
                throw new Error('Por favor, informe a descrição do tipo de serviço.');
            }

            // Validação das associações marcadas como '__OUTROS__'
            for (let i = 0; i < associacoes.length; i++) {
                const assoc = associacoes[i];
                if (assoc.selectedOption === '__OUTROS__') {
                    if (!assoc.novoTitulo.trim()) {
                        throw new Error(`Na associação #${i + 1}, informe o título do novo serviço.`);
                    }
                    if (!assoc.novoDescricao.trim()) {
                        throw new Error(`Na associação #${i + 1}, informe a descrição do novo serviço.`);
                    }
                } else if (!assoc.selectedOption) {
                    throw new Error(`Na associação #${i + 1}, selecione um serviço existente ou escolha "Outros".`);
                }
            }

            // 1. Cria o Tipo de Serviço Pai
            const servicoPai = await servicosService.cadastrarTipoServico({
                titulo: titulo.trim(),
                descricao: descricao.trim(),
            });

            if (!servicoPai || !servicoPai.id) {
                throw new Error('Não foi possível obter o ID do serviço pai criado.');
            }

            let qtdAssociados = 0;

            // 2. Processa cada associação de serviço
            for (const assoc of associacoes) {
                let servicoFilhoId: number | null = null;

                if (assoc.selectedOption === '__OUTROS__') {
                    // Cadastra o novo serviço filho antes de associar
                    const novoFilho = await servicosService.cadastrarTipoServico({
                        titulo: assoc.novoTitulo.trim(),
                        descricao: assoc.novoDescricao.trim(),
                    });

                    if (novoFilho && novoFilho.id) {
                        servicoFilhoId = novoFilho.id;
                    }
                } else {
                    // Serviço já existente selecionado
                    servicoFilhoId = parseInt(assoc.selectedOption, 10);
                }

                if (servicoFilhoId) {
                    await servicosService.cadastrarTipoServicoAssociado(servicoPai.id, servicoFilhoId);
                    qtdAssociados++;
                }
            }

            setStatus({
                type: 'success',
                message: `Tipo de Serviço "${servicoPai.titulo}" cadastrado com sucesso! ${
                    qtdAssociados > 0 ? `(${qtdAssociados} serviço(s) associado(s))` : ''
                }`,
            });

            // Limpa o formulário
            setTitulo('');
            setDescricao('');
            setAssociacoes([]);

            // Recarrega lista de serviços atualizada
            await carregarServicos();
        } catch (error: any) {
            console.error('Erro ao cadastrar tipo de serviço:', error);
            setStatus({
                type: 'error',
                message: error.message || 'Erro ao cadastrar o tipo de serviço. Verifique a API NestJS.',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleLimpar = () => {
        setTitulo('');
        setDescricao('');
        setAssociacoes([]);
        setStatus({ type: '', message: '' });
    };

    const handlePrintEmpty = () => {
        const savedTitulo = titulo;
        const savedDescricao = descricao;
        const savedAssoc = [...associacoes];

        setTitulo('');
        setDescricao('');
        setAssociacoes([
            {
                id: 'p1',
                selectedOption: '',
                novoTitulo: '',
                novoDescricao: '',
            },
        ]);

        setTimeout(() => {
            window.print();
            setTitulo(savedTitulo);
            setDescricao(savedDescricao);
            setAssociacoes(savedAssoc);
        }, 150);
    };

    return (
        <MainLayout currentView="servicos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper" style={{ maxWidth: '960px', margin: '0 auto' }}>
                {/* Cabeçalho da Página */}
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Metodologia</span>
                        <h1 className="welcome-title">Cadastrar Tipo de Serviço</h1>
                        <p className="welcome-subtitle">
                            Definição de tipos de serviços arquitetônicos e associações compostas
                        </p>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                        <button
                            type="button"
                            className="vital-btn"
                            style={{
                                background: 'var(--bg-surface-elevated)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-secondary)',
                            }}
                            onClick={() => onNavigate?.('servicos')}
                        >
                            ← Voltar para Serviços
                        </button>
                    </div>
                </header>

                {/* Mensagens de Alerta / Feedback */}
                {status.message && (
                    <div
                        className={status.type === 'success' ? 'vital-alert-success' : 'vital-alert-error'}
                        style={{
                            padding: '1rem 1.25rem',
                            borderRadius: 'var(--radius-md)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <span>{status.message}</span>
                        <button
                            type="button"
                            onClick={() => setStatus({ type: '', message: '' })}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 'bold' }}
                        >
                            ✕
                        </button>
                    </div>
                )}

                {/* Formulário Principal */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                    {/* Card 1: Campos Principais (titulo e descricao) */}
                    <div className="dashboard-panel-card" style={{ padding: '1.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                            <div>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                                    Dados do Tipo de Serviço
                                </h3>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                    Informações principais do serviço gerenciado pelo backend NestJS
                                </p>
                            </div>
                            <span style={{
                                padding: '0.25rem 0.65rem',
                                borderRadius: '9999px',
                                background: 'rgba(2, 132, 199, 0.1)',
                                color: 'var(--primary)',
                                fontSize: '0.78rem',
                                fontWeight: 600
                            }}>
                                2 Campos Obrigatórios
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div className="form-group">
                                <label className="form-label">
                                    Título do Tipo de Serviço *
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Ex: Arquitetura Residencial, Projeto Executivo, Consultoria BIM"
                                    value={titulo}
                                    onChange={(e) => setTitulo(e.target.value)}
                                    className="vital-input"
                                    style={{ paddingLeft: '1rem' }}
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">
                                    Descrição do Tipo de Serviço *
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    placeholder="Ex: Criação do projeto do zero, detalhamento de cortes, compatibilização..."
                                    value={descricao}
                                    onChange={(e) => setDescricao(e.target.value)}
                                    className="vital-input"
                                    style={{
                                        padding: '0.85rem 1rem',
                                        minHeight: '90px',
                                        resize: 'vertical',
                                        fontFamily: 'inherit',
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Associações de Tipos de Serviço (0 a N) */}
                    <div className="dashboard-panel-card" style={{ padding: '1.75rem' }}>
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.75rem',
                            marginBottom: '1.5rem',
                        }}>
                            <div>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
                                    Serviços Associados (0 a N)
                                </h3>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                                    Vincule tipos de serviços já existentes ou crie novos simultaneamente
                                </p>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <button
                                    type="button"
                                    onClick={carregarServicos}
                                    disabled={carregandoServicos}
                                    className="vital-btn"
                                    style={{
                                        padding: '0.5rem 0.85rem',
                                        fontSize: '0.82rem',
                                        background: 'var(--bg-surface-elevated)',
                                        border: '1px solid var(--border-color)',
                                        color: 'var(--text-secondary)',
                                    }}
                                    title="Atualizar lista de serviços do servidor"
                                >
                                    {carregandoServicos ? '↻ Atualizando...' : '↻ Recarregar Lista'}
                                </button>
                                <button
                                    type="button"
                                    onClick={adicionarAssociacao}
                                    className="vital-btn vital-btn-primary"
                                    style={{ padding: '0.55rem 1.15rem', fontSize: '0.88rem' }}
                                >
                                    + Adicionar Associação
                                </button>
                            </div>
                        </div>

                        {associacoes.length === 0 ? (
                            <div style={{
                                padding: '2rem 1.5rem',
                                textAlign: 'center',
                                background: 'var(--bg-input)',
                                border: '1px dashed var(--border-color)',
                                borderRadius: 'var(--radius-md)',
                            }}>
                                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                                    Nenhum serviço associado no momento.
                                </p>
                                <p style={{ margin: '0.4rem 0 1rem 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                                    Caso este tipo de serviço faça parte de uma cadeia de serviços, clique no botão acima para associar.
                                </p>
                                <button
                                    type="button"
                                    onClick={adicionarAssociacao}
                                    className="vital-btn"
                                    style={{
                                        padding: '0.5rem 1rem',
                                        fontSize: '0.85rem',
                                        background: 'var(--bg-surface)',
                                        border: '1px solid var(--border-color)',
                                        color: 'var(--primary)',
                                    }}
                                >
                                    + Adicionar Primeiro Serviço Associado
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                {associacoes.map((assoc, index) => {
                                    const isOutros = assoc.selectedOption === '__OUTROS__';

                                    return (
                                        <div
                                            key={assoc.id}
                                            style={{
                                                background: 'var(--bg-input)',
                                                border: '1px solid var(--border-color)',
                                                borderRadius: 'var(--radius-lg)',
                                                padding: '1.25rem',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '1rem',
                                                transition: 'all 0.2s ease',
                                            }}
                                        >
                                            {/* Cabeçalho da linha de associação */}
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: '1rem',
                                                flexWrap: 'wrap',
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                                                    <span style={{
                                                        width: '26px',
                                                        height: '26px',
                                                        borderRadius: '50%',
                                                        background: 'var(--primary)',
                                                        color: '#ffffff',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '0.8rem',
                                                        fontWeight: 'bold',
                                                    }}>
                                                        {index + 1}
                                                    </span>
                                                    <span style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                                                        Associação #{index + 1}
                                                    </span>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => removerAssociacao(assoc.id)}
                                                    style={{
                                                        background: 'rgba(239, 68, 68, 0.1)',
                                                        border: '1px solid rgba(239, 68, 68, 0.25)',
                                                        color: '#ef4444',
                                                        padding: '0.4rem 0.75rem',
                                                        borderRadius: 'var(--radius-sm)',
                                                        cursor: 'pointer',
                                                        fontSize: '0.8rem',
                                                        fontWeight: 500,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '0.35rem',
                                                    }}
                                                >
                                                    🗑️ Remover
                                                </button>
                                            </div>

                                            {/* Select com Serviços Cadastrados + Opção "Outros" */}
                                            <div className="form-group">
                                                <label className="form-label">
                                                    Selecione o Tipo de Serviço a Associar *
                                                </label>
                                                <select
                                                    required
                                                    value={assoc.selectedOption}
                                                    onChange={(e) => handleSelectChange(assoc.id, e.target.value)}
                                                    className="vital-input"
                                                    style={{ paddingLeft: '1rem' }}
                                                >
                                                    <option value="">-- Escolha um serviço cadastrado ou selecione "Outros" --</option>
                                                    <optgroup label="Serviços Já Cadastrados">
                                                        {servicosExistentes.map((serv) => (
                                                            <option key={serv.id} value={String(serv.id)}>
                                                                {serv.titulo} {serv.id ? `(ID: ${serv.id})` : ''}
                                                            </option>
                                                        ))}
                                                    </optgroup>
                                                    <optgroup label="Novo Tipo de Serviço">
                                                        <option value="__OUTROS__">
                                                            + Outros (Cadastrar um novo tipo de serviço associado)
                                                        </option>
                                                    </optgroup>
                                                </select>
                                            </div>

                                            {/* Campos adicionais abertos caso "Outros" tenha sido selecionado */}
                                            {isOutros && (
                                                <div style={{
                                                    background: 'var(--bg-surface)',
                                                    border: '1px solid var(--border-color)',
                                                    borderRadius: 'var(--radius-md)',
                                                    padding: '1.15rem',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '1rem',
                                                    animation: 'fadeIn 0.2s ease',
                                                }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>
                                                            Novo Tipo de Serviço a ser Cadastrado & Associado
                                                        </span>
                                                    </div>

                                                    <div className="form-group">
                                                        <label className="form-label">
                                                            Título do Novo Serviço Associado *
                                                        </label>
                                                        <input
                                                            type="text"
                                                            required
                                                            placeholder="Ex: Projeto Estrutural, Levantamento Topográfico"
                                                            value={assoc.novoTitulo}
                                                            onChange={(e) => handleNovoTituloChange(assoc.id, e.target.value)}
                                                            className="vital-input"
                                                            style={{ paddingLeft: '1rem' }}
                                                        />
                                                    </div>

                                                    <div className="form-group">
                                                        <label className="form-label">
                                                            Descrição do Novo Serviço Associado *
                                                        </label>
                                                        <textarea
                                                            required
                                                            rows={2}
                                                            placeholder="Descreva o escopo e procedimento deste novo serviço..."
                                                            value={assoc.novoDescricao}
                                                            onChange={(e) => handleNovoDescricaoChange(assoc.id, e.target.value)}
                                                            className="vital-input"
                                                            style={{
                                                                padding: '0.75rem 1rem',
                                                                minHeight: '70px',
                                                                resize: 'vertical',
                                                                fontFamily: 'inherit',
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Barra de Ações Inferior */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '1rem',
                        marginTop: '0.5rem',
                    }}>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                type="button"
                                onClick={handlePrintEmpty}
                                className="vital-btn"
                                style={{
                                    background: 'var(--bg-surface-elevated)',
                                    border: '1px solid var(--border-color)',
                                    color: 'var(--text-secondary)',
                                }}
                            >
                                🖨️ Imprimir Formulário Vazio
                            </button>
                            <button
                                type="button"
                                onClick={handleLimpar}
                                className="vital-btn"
                                style={{
                                    background: 'transparent',
                                    border: '1px solid var(--border-color)',
                                    color: 'var(--text-muted)',
                                }}
                            >
                                Limpar
                            </button>
                        </div>

                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button
                                type="submit"
                                disabled={loading}
                                className="vital-btn vital-btn-primary"
                                style={{ minWidth: '220px' }}
                            >
                                {loading ? 'Salvando Tipo de Serviço...' : 'Salvar Tipo de Serviço'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </MainLayout>
    );
};

export default CadastrarTipoServico;
