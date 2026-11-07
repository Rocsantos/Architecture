import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Alert } from './Alert';
import { CampoTexto } from './form/Campos';
import { useAppNavigation } from '../../routes/useAppNavigation';
import { useAuth } from '../../services/auth.context';
import { pode } from '../../services/permissoes.service';
import {
    atualizarConfiguracao,
    buscarConfiguracao,
    verificarDiretorio,
} from '../../services/configuracao.service';

interface ConfiguracoesModalProps {
    onFechar: () => void;
}

type Feedback = { tipo: 'error' | 'success' | 'warning'; mensagem: string } | null;

/** Configurações da plataforma e acesso à gestão de cargos, conforme as permissões do usuário. */
export const ConfiguracoesModal: React.FC<ConfiguracoesModalProps> = ({ onFechar }) => {
    const { user } = useAuth();
    const podeEditar = pode(user, 'CONFIGURACAO', 'editar');
    const podeVerCargos = pode(user, 'CARGO', 'ver');
    const podeCriarCargo = pode(user, 'CARGO', 'criar');
    const { navegar } = useAppNavigation();

    const [caminho, setCaminho] = useState('');
    const [caminhoOriginal, setCaminhoOriginal] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [processando, setProcessando] = useState(false);
    const [feedback, setFeedback] = useState<Feedback>(null);

    useEffect(() => {
        buscarConfiguracao('CAMINHO_DOCUMENTOS')
            .then(config => {
                setCaminho(config.valor);
                setCaminhoOriginal(config.valor);
            })
            .catch((err: Error) => setFeedback({ tipo: 'error', mensagem: err.message }))
            .finally(() => setCarregando(false));
    }, []);

    const testarAcesso = async () => {
        setProcessando(true);
        setFeedback(null);
        try {
            await verificarDiretorio(caminho);
            setFeedback({ tipo: 'success', mensagem: 'Diretório acessível.' });
        } catch (err) {
            setFeedback({ tipo: 'warning', mensagem: String(err) });
        } finally {
            setProcessando(false);
        }
    };

    const salvar = async () => {
        setProcessando(true);
        setFeedback(null);
        try {
            // Garante que o diretório existe antes de gravar a configuração para todos os usuários
            await verificarDiretorio(caminho);
        } catch (err) {
            setFeedback({ tipo: 'warning', mensagem: String(err) });
            setProcessando(false);
            return;
        }

        try {
            const config = await atualizarConfiguracao('CAMINHO_DOCUMENTOS', caminho.trim());
            setCaminho(config.valor);
            setCaminhoOriginal(config.valor);
            setFeedback({ tipo: 'success', mensagem: 'Configurações salvas com sucesso.' });
        } catch (err: any) {
            setFeedback({ tipo: 'error', mensagem: err?.message ?? String(err) });
        } finally {
            setProcessando(false);
        }
    };

    const alterado = caminho.trim() !== caminhoOriginal && caminho.trim() !== '';

    const abrirTela = (rota: string) => {
        onFechar();
        navegar(rota);
    };

    return (
        <Modal
            titulo="Configurações da Plataforma"
            larguraMaxima="560px"
            onFechar={onFechar}
            bloqueado={processando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={processando}>
                        {podeEditar ? 'Cancelar' : 'Fechar'}
                    </button>
                    {podeEditar && (
                        <button
                            type="button"
                            className="vital-btn vital-btn-primary"
                            style={{ minWidth: '120px' }}
                            onClick={salvar}
                            disabled={processando || carregando || !alterado}
                        >
                            {processando ? 'Salvando...' : 'Salvar'}
                        </button>
                    )}
                </>
            }
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {!podeEditar && (
                    <Alert type="info">Somente administradores podem alterar as configurações da plataforma.</Alert>
                )}

                {feedback && (
                    <Alert type={feedback.tipo} onClose={() => setFeedback(null)}>
                        {feedback.mensagem}
                    </Alert>
                )}

                <span className="sidebar-section-subtitle" style={{ paddingLeft: 0 }}>Armazenamento de Documentos</span>

                <CampoTexto
                    label="Diretório dos documentos dos clientes"
                    placeholder={carregando ? 'Carregando...' : '\\\\servidor\\pasta\\Clientes ou D:\\Documentos'}
                    value={caminho}
                    onChange={e => setCaminho(e.target.value)}
                    readOnly={!podeEditar}
                    disabled={carregando || processando}
                    extra={
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginTop: '0.4rem' }}>
                            <small style={{ color: 'var(--text-muted)', fontSize: '0.78rem', lineHeight: 1.4 }}>
                                Caminho local ou de rede (UNC). Cada cliente terá uma subpasta "&lt;id&gt; - &lt;nome&gt;".
                            </small>
                            {podeEditar && (
                                <button
                                    type="button"
                                    className="vital-btn vital-btn-secondary vital-btn-sm"
                                    onClick={testarAcesso}
                                    disabled={processando || carregando || !caminho.trim()}
                                >
                                    Testar acesso
                                </button>
                            )}
                        </div>
                    }
                />

                {(podeVerCargos || podeCriarCargo) && (
                    <>
                        <span className="sidebar-section-subtitle" style={{ paddingLeft: 0 }}>Cargos e Permissões</span>
                        <div className="config-cargos">
                            <small className="config-cargos-texto">
                                Crie cargos e marque no checklist o que cada um pode fazer. O cargo de cada usuário é escolhido na tela Equipe.
                            </small>
                            <div className="config-cargos-acoes">
                                {podeVerCargos && (
                                    <button
                                        type="button"
                                        className="vital-btn vital-btn-secondary vital-btn-sm"
                                        onClick={() => abrirTela('cargos')}
                                        disabled={processando}
                                    >
                                        Gerenciar Cargos
                                    </button>
                                )}
                                {podeCriarCargo && (
                                    <button
                                        type="button"
                                        className="vital-btn vital-btn-primary vital-btn-sm"
                                        onClick={() => abrirTela('cadastrar-cargo')}
                                        disabled={processando}
                                    >
                                        + Criar Cargo
                                    </button>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    );
};
