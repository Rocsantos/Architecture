import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { Paginacao } from '../../components/ui/Paginacao';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { cargoBuscarTodos, CargoResponse } from '../../services/cargos.service';
import { pode } from '../../services/permissoes.service';
import {
    usuarioAtualizar,
    usuarioBuscarTodos,
    usuarioDeletar,
    usuarioReativar,
    UsuarioResponse,
} from '../../services/usuarios.service';
import { UsuarioTabela } from './components/UsuarioTabela';

interface ListarEquipeProps {
    onNavigate?: (view: string) => void;
}

const TAMANHO_PAGINA = 15;
const LIMITE_CARGOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const ListarEquipe: React.FC<ListarEquipeProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const podeEditar = pode(user, 'USUARIO', 'editar');
    const podeVerCargos = pode(user, 'CARGO', 'ver');

    const [usuarios, setUsuarios] = useState<UsuarioResponse[]>([]);
    const [totalRegistros, setTotalRegistros] = useState(0);
    const [pagina, setPagina] = useState(1);
    const [cargos, setCargos] = useState<CargoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [salvandoId, setSalvandoId] = useState<string | null>(null);
    const [usuarioParaDesativar, setUsuarioParaDesativar] = useState<UsuarioResponse | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const carregar = useCallback(async (page: number) => {
        setErro(null);
        try {
            const { usuarios: lista, total } = await usuarioBuscarTodos(page, TAMANHO_PAGINA);
            setUsuarios(lista);
            setTotalRegistros(total);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregar(pagina);
    }, [pagina, carregar]);

    useEffect(() => {
        if (!podeVerCargos) return;
        cargoBuscarTodos(1, LIMITE_CARGOS)
            .then(({ cargos: lista }) => setCargos(lista))
            .catch(err => setFeedback({ type: 'error', message: mensagemDe(err) }));
    }, [podeVerCargos]);

    const trocarCargo = async (usuario: UsuarioResponse, valor: string) => {
        setSalvandoId(usuario.id);
        setFeedback(null);
        try {
            await usuarioAtualizar(usuario.id, { cargoId: valor ? Number(valor) : null });
            await carregar(pagina);
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvandoId(null);
        }
    };

    const confirmarDesativacao = async () => {
        if (!usuarioParaDesativar) return;
        setDesativando(true);
        try {
            await usuarioDeletar(usuarioParaDesativar.id);
            setFeedback({ type: 'success', message: `Usuário "${usuarioParaDesativar.username}" desativado com sucesso!` });
            await carregar(pagina);
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setUsuarioParaDesativar(null);
            setDesativando(false);
        }
    };

    const reativar = async (usuario: UsuarioResponse) => {
        setFeedback(null);
        try {
            await usuarioReativar(usuario.id);
            setFeedback({ type: 'success', message: `Usuário "${usuario.username}" reativado com sucesso!` });
            await carregar(pagina);
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        }
    };

    const totalPaginas = Math.ceil(totalRegistros / TAMANHO_PAGINA) || 1;

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando equipe...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar a equipe</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={() => carregar(pagina)} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <UsuarioTabela
                usuarios={usuarios}
                cargos={cargos}
                usuarioLogadoId={user?.id}
                salvandoId={salvandoId}
                onTrocarCargo={podeEditar && podeVerCargos ? trocarCargo : undefined}
                onEditar={podeEditar ? u => onNavigate?.(montarCaminho('editar-usuario', { id: u.id })) : undefined}
                onDesativar={pode(user, 'USUARIO', 'excluir') ? setUsuarioParaDesativar : undefined}
                onReativar={podeEditar ? reativar : undefined}
            />
        );
    };

    return (
        <MainLayout currentView="equipe" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1100px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Administração • Acesso</span>
                        <h1 className="welcome-title">Equipe</h1>
                        <p className="welcome-subtitle">Usuários do sistema e o cargo de cada um</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {pode(user, 'USUARIO', 'criar') && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-usuario')}>
                                + Novo Usuário
                            </button>
                        )}
                    </div>
                </header>

                {feedback && (
                    <Alert type={feedback.type} onClose={() => setFeedback(null)}>
                        {feedback.message}
                    </Alert>
                )}

                <div className="dashboard-panel-card cliente-tabela-card">
                    {renderConteudo()}

                    {!loading && !erro && totalPaginas > 1 && (
                        <Paginacao
                            pagina={pagina}
                            totalPaginas={totalPaginas}
                            totalRegistros={totalRegistros}
                            rotuloRegistros="usuários"
                            onMudarPagina={p => setPagina(Math.min(totalPaginas, Math.max(1, p)))}
                        />
                    )}
                </div>

                {usuarioParaDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar usuário"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setUsuarioParaDesativar(null)}
                    >
                        Deseja desativar <strong>{usuarioParaDesativar.username}</strong>? O acesso é bloqueado na hora,
                        e as OS e os documentos dele continuam registrados.
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarEquipe;
