import React, { useCallback, useEffect, useState } from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { cargoBuscarTodos, cargoDeletar, CargoResponse } from '../../services/cargos.service';
import { CARGO_ADMIN, pode } from '../../services/permissoes.service';

interface ListarCargoProps {
    onNavigate?: (view: string) => void;
}

/** Cargos são poucos: a tela carrega até este limite, sem paginação visual. */
const LIMITE_CARGOS = 100;

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const ListarCargo: React.FC<ListarCargoProps> = ({ onNavigate }) => {
    const { user } = useAuth();
    const [cargos, setCargos] = useState<CargoResponse[]>([]);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [cargoParaDesativar, setCargoParaDesativar] = useState<CargoResponse | null>(null);
    const [desativando, setDesativando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const carregar = useCallback(async () => {
        setErro(null);
        try {
            const { cargos: lista } = await cargoBuscarTodos(1, LIMITE_CARGOS);
            setCargos(lista);
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const confirmarDesativacao = async () => {
        if (!cargoParaDesativar) return;
        setDesativando(true);
        try {
            await cargoDeletar(cargoParaDesativar.id);
            setFeedback({ type: 'success', message: `Cargo "${cargoParaDesativar.nome}" desativado com sucesso!` });
            setCargoParaDesativar(null);
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
            setCargoParaDesativar(null);
        } finally {
            setDesativando(false);
        }
    };

    const renderConteudo = () => {
        if (loading) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando cargos...</p>
                </div>
            );
        }
        if (erro) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar os cargos</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <div style={{ overflowX: 'auto' }}>
                <table className="cliente-tabela">
                    <thead>
                        <tr>
                            <th>Cargo</th>
                            <th>Usuários</th>
                            <th className="col-acoes">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {cargos.map(cargo => {
                            const fixo = cargo.nome === CARGO_ADMIN;
                            return (
                                <tr key={cargo.id}>
                                    <td>
                                        <div className="cel-principal">{cargo.nome}</div>
                                        {cargo.descricao && <div className="cel-sub">{cargo.descricao}</div>}
                                    </td>
                                    <td className="cel-texto">{cargo._count?.usuarios ?? 0}</td>
                                    <td className="col-acoes">
                                        <div className="cel-acoes">
                                            {fixo && <span className="cel-sub">Cargo fixo, com todas as permissões</span>}
                                            {!fixo && pode(user, 'CARGO', 'editar') && (
                                                <button
                                                    type="button"
                                                    className="vital-btn vital-btn-sm vital-btn-secondary"
                                                    onClick={() => onNavigate?.(montarCaminho('editar-cargo', { id: cargo.id }))}
                                                >
                                                    ✏️ Editar
                                                </button>
                                            )}
                                            {!fixo && pode(user, 'CARGO', 'excluir') && (
                                                <button
                                                    type="button"
                                                    className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                                    onClick={() => setCargoParaDesativar(cargo)}
                                                    title="Desativar cargo"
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
        <MainLayout currentView="cargos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1100px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Configurações • Acesso</span>
                        <h1 className="welcome-title">Cargos</h1>
                        <p className="welcome-subtitle">O que cada cargo pode ver, criar, editar e excluir</p>
                    </div>
                    <div className="cliente-header-acoes">
                        {pode(user, 'CARGO', 'criar') && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('cadastrar-cargo')}>
                                + Novo Cargo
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
                </div>

                {cargoParaDesativar && (
                    <ConfirmacaoModal
                        titulo="Desativar cargo"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setCargoParaDesativar(null)}
                    >
                        Deseja desativar o cargo <strong>{cargoParaDesativar.nome}</strong>?
                    </ConfirmacaoModal>
                )}
            </div>
        </MainLayout>
    );
};

export default ListarCargo;
