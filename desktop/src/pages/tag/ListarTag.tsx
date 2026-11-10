import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Paginacao } from '../../components/ui/Paginacao';
import { useAuth } from '../../services/auth.context';
import type { ITag } from '../../services/catalogos.service';
import { pode } from '../../services/permissoes.service';
import { tagBuscarTodos, tagDeletar } from '../../services/tags.service';
import { TagBadge } from '../ordemServico/components/OsBadges';
import { TagModal } from './components/TagModal';

interface ListarTagProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 20;
const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Catálogo de tags das OS. As tags filtram a lista de OS e as visões (ADR 009) */
export const ListarTag: React.FC<ListarTagProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeCriar = pode(user, 'TAG', 'criar');
    const podeEditar = pode(user, 'TAG', 'editar');
    const podeExcluir = pode(user, 'TAG', 'excluir');

    const [tags, setTags] = useState<ITag[]>([]);
    const [total, setTotal] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [nome, setNome] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [editando, setEditando] = useState<ITag | 'nova' | null>(null);
    const [paraDesativar, setParaDesativar] = useState<ITag | null>(null);
    const [desativando, setDesativando] = useState(false);

    const carregar = useCallback(async () => {
        setCarregando(true);
        setErro(null);
        try {
            const resultado = await tagBuscarTodos(pagina, TAMANHO_PAGINA, nome);
            setTags(resultado.tags);
            setTotal(resultado.total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [pagina, nome]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const totalPaginas = Math.ceil(total / TAMANHO_PAGINA) || 1;

    const confirmarDesativacao = async () => {
        if (!paraDesativar) return;
        setDesativando(true);
        try {
            await tagDeletar(paraDesativar.id);
            setFeedback({ type: 'success', message: `Tag "${paraDesativar.nome}" desativada.` });
            if (tags.length === 1 && pagina > 1) setPagina(p => p - 1);
            else await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setParaDesativar(null);
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando tags...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar as tags</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        if (tags.length === 0) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">🏷️</div>
                    <h3>{nome.trim() ? 'Nenhuma tag com esse nome' : 'Nenhuma tag cadastrada'}</h3>
                    {podeCriar && !nome.trim() && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova tag</button>
                    )}
                </div>
            );
        }
        return (
            <table className="cliente-tabela">
                <thead>
                    <tr>
                        <th>Tag</th>
                        <th>Cor</th>
                        <th className="col-acoes">Ações</th>
                    </tr>
                </thead>
                <tbody>
                    {tags.map(tag => (
                        <tr key={tag.id}>
                            <td><TagBadge tag={tag} /></td>
                            <td className="cel-mono cel-texto">{tag.cor.toUpperCase()}</td>
                            <td className="col-acoes">
                                <div className="cel-acoes">
                                    {podeEditar && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setEditando(tag)}>
                                            ✏️ Editar
                                        </button>
                                    )}
                                    {podeExcluir && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => setParaDesativar(tag)}
                                            title="Desativar tag">🗑️</button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    };

    return (
        <MainLayout currentView="tags" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '900px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Tags</span>
                        <h1 className="welcome-title">Tags das OS</h1>
                        <p className="welcome-subtitle">Marque as OS com tags para filtrar a lista, o Gantt, a linha do tempo, o Kanban e o painel</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {podeCriar && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => setEditando('nova')}>+ Nova tag</button>
                        )}
                    </div>
                </header>

                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}

                <div className="dashboard-panel-card cliente-filtros">
                    <div className="cliente-busca">
                        <input
                            type="text"
                            className="vital-input"
                            placeholder="Buscar pelo nome..."
                            value={nome}
                            onChange={e => { setNome(e.target.value); setPagina(1); }}
                        />
                        <span className="cliente-busca-icone">🔍</span>
                    </div>
                </div>

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}
                    {!carregando && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={total}
                            rotuloRegistros="tags"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {editando && (
                    <TagModal
                        tag={editando === 'nova' ? null : editando}
                        onFechar={() => setEditando(null)}
                        onSalva={() => {
                            setFeedback({ type: 'success', message: editando === 'nova' ? 'Tag cadastrada.' : 'Tag atualizada.' });
                            setEditando(null);
                            carregar();
                        }}
                    />
                )}
                {paraDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar tag"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setParaDesativar(null)}
                    >
                        Deseja desativar a tag <TagBadge tag={paraDesativar} />? Ela some das OS. Cadastrar de novo uma tag com o mesmo nome
                        a reativa, e ela volta para as mesmas OS.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarTag;
