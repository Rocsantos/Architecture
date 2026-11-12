import React from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { limparClienteEmEdicao } from '../../services/clientes.service';
import { useClienteForm } from './hooks/useClienteForm';
import { FormularioCliente } from './components/FormularioCliente';

interface CadastrarClienteProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarCliente: React.FC<CadastrarClienteProps> = ({ onNavigate }) => {
    const controle = useClienteForm();
    const { clienteAtual, modoEdicao, carregando, status, fecharStatus, limpar } = controle;

    const irParaLista = () => {
        limparClienteEmEdicao();
        onNavigate?.('listar-cliente');
    };

    const cancelarEdicao = () => {
        limpar();
        onNavigate?.('listar-cliente');
    };

    return (
        <MainLayout currentView="clientes" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1050px' }}>
                {/* Cabeçalho */}
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Módulo de Clientes • Domínio Pessoas</span>
                        <h1 className="welcome-title">
                            {modoEdicao ? `Editar Cliente #${clienteAtual?.id}` : 'Cadastrar Novo Cliente'}
                        </h1>
                        <p className="welcome-subtitle">
                            {modoEdicao
                                ? 'Atualização cadastral com sincronização entre Cliente, Pessoa Física, Empresas e Imóveis'
                                : 'Cliente pessoa física ou somente pessoa jurídica, com uma ou mais empresas vinculadas'}
                        </p>
                    </div>

                    <div className="cliente-header-acoes">
                        {modoEdicao && (
                            <button type="button" className="vital-btn vital-btn-danger-soft" onClick={cancelarEdicao}>
                                ✕ Cancelar Edição
                            </button>
                        )}
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={irParaLista}>
                            ← Ver Lista de Clientes
                        </button>
                    </div>
                </header>

                {status && (
                    <Alert type={status.type} onClose={fecharStatus}>
                        {status.message}
                        {(status.type === 'success' || status.type === 'warning') && (
                            <>
                                {' '}
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={irParaLista}>
                                    Ver na Lista →
                                </button>
                            </>
                        )}
                    </Alert>
                )}

                {carregando ? (
                    <div className="dashboard-panel-card estado-lista">
                        <div className="loading-spinner-ring" />
                        <p>Carregando dados do cliente...</p>
                    </div>
                ) : (
                    <FormularioCliente
                        controle={controle}
                        rotuloSalvar={modoEdicao ? '💾 Salvar Alterações do Cliente' : '✓ Concluir Cadastro de Cliente'}
                        acaoSecundaria={{ rotulo: 'Limpar Campos', onClick: limpar }}
                    />
                )}
            </div>
        </MainLayout>
    );
};

export default CadastrarCliente;
