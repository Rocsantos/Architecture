import React from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoSelect, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { useAuth } from '../../services/auth.context';
import { pode } from '../../services/permissoes.service';
import { useUsuarioForm } from './hooks/useUsuarioForm';

interface CadastrarUsuarioProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarUsuario: React.FC<CadastrarUsuarioProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const usuarioId = id ?? null;
    const modoEdicao = usuarioId !== null;
    const podeEscolherCargo = pode(user, 'CARGO', 'ver');
    const voltar = () => onNavigate?.('equipe');

    const {
        form, cargos, carregando, erroCarregamento, recarregar, salvando, erro, fecharErro, alterarCampo, submit,
    } = useUsuarioForm(usuarioId, podeEscolherCargo, voltar);

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando usuário...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o usuário</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" onClick={recarregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <form onSubmit={submit} className="cliente-form">
                <SecaoCard titulo="👤 Dados do Usuário">
                    <div className="form-grid">
                        <CampoTexto
                            label="Nome de usuário *"
                            value={form.username}
                            maxLength={63}
                            autoComplete="off"
                            onChange={e => alterarCampo('username', e.target.value)}
                        />
                        <CampoTexto
                            label="E-mail *"
                            type="email"
                            value={form.email}
                            maxLength={255}
                            autoComplete="off"
                            onChange={e => alterarCampo('email', e.target.value)}
                        />
                        <CampoTexto
                            label={modoEdicao ? 'Nova senha (deixe em branco para manter)' : 'Senha *'}
                            type="password"
                            value={form.password}
                            autoComplete="new-password"
                            onChange={e => alterarCampo('password', e.target.value)}
                        />
                        {podeEscolherCargo && (
                            <CampoSelect
                                label="Cargo"
                                value={form.cargoId}
                                opcoes={[
                                    { value: '', label: 'Sem cargo' },
                                    ...cargos.map(c => ({ value: c.id, label: c.nome })),
                                ]}
                                onChange={e => alterarCampo('cargoId', e.target.value)}
                            />
                        )}
                    </div>
                </SecaoCard>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando ? 'Salvando Usuário...' : 'Salvar Usuário'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView="equipe" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '900px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Administração • Equipe</span>
                        <h1 className="welcome-title">{modoEdicao ? 'Editar Usuário' : 'Novo Usuário'}</h1>
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarUsuario;
