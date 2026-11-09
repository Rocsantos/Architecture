import React from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoSelect, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { EditorTextoContrato } from './components/EditorTextoContrato';
import { useModeloContratoForm } from './hooks/useModeloContratoForm';
import { LIMITE_TITULO } from './modeloContrato.form';

interface CadastrarModeloContratoProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarModeloContrato: React.FC<CadastrarModeloContratoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const modeloId = id === undefined ? null : Number(id);
    const modoEdicao = modeloId !== null;
    const voltar = () => onNavigate?.('modelos-contrato');

    const {
        tipos, campos, form, carregando, erroCarregamento, recarregar, salvando, erro, fecharErro, alterar, submit,
    } = useModeloContratoForm(modeloId, voltar);

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando modelo...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o modelo</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" onClick={recarregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <form onSubmit={submit} className="cliente-form">
                <SecaoCard titulo="📄 Dados do Modelo" descricao="O modelo padrão é sugerido ao criar um contrato com este tipo de serviço.">
                    <div className="form-grid">
                        <CampoTexto
                            label="Título *"
                            value={form.titulo}
                            maxLength={LIMITE_TITULO}
                            placeholder="Ex: Contrato de projeto residencial"
                            onChange={e => alterar('titulo', e.target.value)}
                        />
                        <CampoSelect
                            label="Tipo de serviço *"
                            value={form.tipoServicoId}
                            onChange={e => alterar('tipoServicoId', e.target.value)}
                            opcoes={[
                                { value: '', label: 'Selecione...' },
                                ...tipos.map(t => ({ value: t.id, label: t.titulo })),
                            ]}
                        />
                        <label className="checkbox-label form-span-2">
                            <input type="checkbox" checked={form.padrao} onChange={e => alterar('padrao', e.target.checked)} />
                            Modelo padrão deste tipo de serviço (substitui o padrão atual, se houver)
                        </label>
                    </div>
                </SecaoCard>

                <SecaoCard
                    titulo="✍️ Texto do Contrato"
                    descricao="Os campos entre chaves são trocados pelos dados do contrato quando a versão é gerada. Mudar o modelo não altera versões já seladas."
                >
                    <EditorTextoContrato
                        valor={form.texto}
                        onChange={valor => alterar('texto', valor)}
                        campos={campos}
                        placeholder="CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ARQUITETURA&#10;&#10;CONTRATANTE: {{cliente.nome}}, inscrito sob o nº {{cliente.documento}}..."
                    />
                </SecaoCard>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando ? 'Salvando Modelo...' : 'Salvar Modelo'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView={modoEdicao ? 'editar-modelo-contrato' : 'cadastrar-modelo-contrato'} onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1200px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Modelos</span>
                        <h1 className="welcome-title">{modoEdicao ? 'Editar Modelo de Contrato' : 'Novo Modelo de Contrato'}</h1>
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarModeloContrato;
