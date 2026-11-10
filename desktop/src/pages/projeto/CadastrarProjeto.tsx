import React from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoTextarea, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { OrdensSugeridas } from './components/OrdensSugeridas';
import { useProjetoForm } from './hooks/useProjetoForm';
import { LIMITE_OBSERVACAO, LIMITE_TITULO } from './projeto.form';

interface CadastrarProjetoProps {
    onNavigate?: (view: string) => void;
}

/** Criação: /contratos/:contratoId/projeto (com as OS sugeridas). Edição: /projetos/:id/editar (título e observação). */
export const CadastrarProjeto: React.FC<CadastrarProjetoProps> = ({ onNavigate }) => {
    const { contratoId: contratoParam, id } = useParams<{ contratoId: string; id: string }>();
    const contratoId = contratoParam === undefined ? null : Number(contratoParam);
    const projetoId = id === undefined ? null : Number(id);
    const { user } = useAuth();

    const abrirProjeto = (salvo: number) => onNavigate?.(montarCaminho('detalhe-projeto', { id: salvo }));
    const voltar = () => onNavigate?.(projetoId !== null
        ? montarCaminho('detalhe-projeto', { id: projetoId })
        : contratoId !== null ? montarCaminho('detalhe-contrato', { id: contratoId }) : 'projetos');

    const {
        criando, form, catalogos, carregando, erroCarregamento, recarregar, salvando, erro, fecharErro,
        alterar, alterarOrdem, adicionarOrdem, removerOrdem, copiarDaPrimeira, submit,
    } = useProjetoForm(contratoId, projetoId, abrirProjeto);

    const marcadas = form.ordens.filter(o => o.incluir).length;

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>{criando ? 'Montando as OS sugeridas...' : 'Carregando projeto...'}</p>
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

                {criando && (
                    <SecaoCard
                        titulo="📋 OS sugeridas"
                        descricao="Uma OS por tipo filho de cada serviço do contrato; serviço sem filhos sugere ele mesmo. Ajuste antes de confirmar: nada é gravado até salvar."
                        acao={
                            <div className="cel-acoes">
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={copiarDaPrimeira} disabled={marcadas < 2}>
                                    Copiar equipe e datas da 1ª
                                </button>
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={adicionarOrdem}>
                                    + Adicionar OS
                                </button>
                            </div>
                        }
                    >
                        <OrdensSugeridas
                            ordens={form.ordens}
                            catalogos={catalogos}
                            usuarioLogadoId={user?.id}
                            onAlterar={alterarOrdem}
                            onRemover={removerOrdem}
                        />
                    </SecaoCard>
                )}

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando
                            ? 'Salvando...'
                            : criando ? `✓ Criar projeto com ${marcadas} OS` : 'Salvar Projeto'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView={criando ? 'cadastrar-projeto' : 'editar-projeto'} onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1100px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Projetos{contratoId !== null ? ` • Contrato nº ${contratoId}` : ''}</span>
                        <h1 className="welcome-title">{criando ? 'Criar Projeto' : `Editar Projeto nº ${projetoId}`}</h1>
                        {criando && (
                            <p className="welcome-subtitle">O projeto nasce do contrato assinado. As OS confirmadas aqui são criadas junto.</p>
                        )}
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarProjeto;
