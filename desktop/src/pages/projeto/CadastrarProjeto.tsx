import React from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoTextarea, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { montarCaminho } from '../../routes/paths';
import { useProjetoForm } from './hooks/useProjetoForm';
import { LIMITE_OBSERVACAO, LIMITE_TITULO } from './projeto.form';

interface CadastrarProjetoProps {
    onNavigate?: (view: string) => void;
}

/** Edição do projeto (/projetos/:id/editar): título e observação. O projeto nasce na assinatura do contrato (ADR 013). */
export const CadastrarProjeto: React.FC<CadastrarProjetoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const projetoId = Number(id);

    const abrirProjeto = (salvo: number) => onNavigate?.(montarCaminho('detalhe-projeto', { id: salvo }));
    const voltar = () => onNavigate?.(montarCaminho('detalhe-projeto', { id: projetoId }));

    const { form, carregando, erroCarregamento, recarregar, salvando, erro, fecharErro, alterar, submit } = useProjetoForm(projetoId, abrirProjeto);

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando projeto...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível abrir o formulário</h3>
                    <p>{erroCarregamento}</p>
                    <div className="cel-acoes" style={{ justifyContent: 'center' }}>
                        <button type="button" onClick={voltar} className="vital-btn vital-btn-secondary">← Voltar</button>
                        <button type="button" onClick={recarregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                    </div>
                </div>
            );
        }
        return (
            <form onSubmit={submit} className="cliente-form">
                <SecaoCard titulo="🏗️ Projeto" descricao="Cliente, imóvel e serviços vêm do contrato.">
                    <div className="form-grid">
                        <CampoTexto
                            label="Título *"
                            largo
                            value={form.titulo}
                            maxLength={LIMITE_TITULO}
                            onChange={e => alterar('titulo', e.target.value)}
                        />
                        <CampoTextarea
                            label="Observação"
                            largo
                            value={form.observacao}
                            maxLength={LIMITE_OBSERVACAO}
                            onChange={e => alterar('observacao', e.target.value)}
                        />
                    </div>
                </SecaoCard>


                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando ? 'Salvando...' : 'Salvar Projeto'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView="editar-projeto" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '900px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Projetos</span>
                        <h1 className="welcome-title">Editar Projeto nº {projetoId}</h1>
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarProjeto;
