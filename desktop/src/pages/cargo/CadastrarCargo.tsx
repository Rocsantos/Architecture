import React from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { ChecklistPermissoes } from './components/ChecklistPermissoes';
import { useCargoForm } from './hooks/useCargoForm';

interface CadastrarCargoProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarCargo: React.FC<CadastrarCargoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const cargoId = id === undefined ? null : Number(id);
    const modoEdicao = cargoId !== null;
    const voltar = () => onNavigate?.('cargos');

    const {
        catalogo, form, carregando, erroCarregamento, recarregar, salvando, erro, fecharErro, alterarCampo, alternarAcao, submit,
    } = useCargoForm(cargoId, voltar);

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando cargo...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o cargo</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" onClick={recarregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <form onSubmit={submit} className="cliente-form">
                <SecaoCard titulo="🪪 Dados do Cargo">
                    <div className="form-grid">
                        <CampoTexto
                            label="Nome *"
                            value={form.nome}
                            maxLength={63}
                            onChange={e => alterarCampo('nome', e.target.value)}
                        />
                        <CampoTexto
                            label="Descrição"
                            value={form.descricao}
                            maxLength={255}
                            onChange={e => alterarCampo('descricao', e.target.value)}
                        />
                    </div>
                </SecaoCard>

                <SecaoCard titulo="✅ Permissões" descricao="Marque o que este cargo pode fazer. Excluir desativa o registro. O traço indica ação que não se aplica.">
                    <ChecklistPermissoes catalogo={catalogo} checklist={form.checklist} onAlternar={alternarAcao} />
                </SecaoCard>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando ? 'Salvando Cargo...' : 'Salvar Cargo'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView="cargos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1000px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Administração • Cargos</span>
                        <h1 className="welcome-title">{modoEdicao ? 'Editar Cargo' : 'Novo Cargo'}</h1>
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarCargo;
