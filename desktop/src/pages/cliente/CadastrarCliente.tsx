import React from 'react';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { limparClienteEmEdicao } from '../../services/clientes.service';
import { useClienteForm } from './hooks/useClienteForm';
import { AnexoDocumentoButton } from './components/AnexoDocumentoButton';
import { RenderAnexo } from './components/SecaoCard';
import { SecaoPessoaFisica } from './components/SecaoPessoaFisica';
import { SecaoPessoaJuridica } from './components/SecaoPessoaJuridica';
import { SecaoContatos } from './components/SecaoContatos';
import { SecaoEndereco } from './components/SecaoEndereco';

interface CadastrarClienteProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarCliente: React.FC<CadastrarClienteProps> = ({ onNavigate }) => {
    const {
        form, handleChange, clienteAtual, modoEdicao, carregando, salvando, etapaSalvamento,
        status, fecharStatus, documentosPendentes, copias, anexarDocumento, removerDocumento,
        buscandoCep, buscarCep, submit, limpar,
    } = useClienteForm();

    const irParaLista = () => {
        limparClienteEmEdicao();
        onNavigate?.('listar-cliente');
    };

    const cancelarEdicao = () => {
        limpar();
        onNavigate?.('listar-cliente');
    };

    const renderAnexo: RenderAnexo = (tipo, descricao, rotulo) => (
        <AnexoDocumentoButton
            tipo={tipo}
            descricao={descricao}
            rotulo={rotulo}
            pendente={documentosPendentes.find(d => d.tipoDocumento === tipo)}
            jaArquivado={copias[tipo]}
            onAnexar={anexarDocumento}
            onRemover={removerDocumento}
        />
    );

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
                                ? 'Atualização cadastral com sincronização entre Cliente, Pessoa Física, Pessoa Jurídica e Imóveis'
                                : 'Cadastro unificado de cliente com vínculo direto à Pessoa Física (titular/representante) e Empresa'}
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
                        {status.type !== 'error' && (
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
                    <form onSubmit={submit} className="cliente-form">
                        <SecaoPessoaFisica form={form} onChange={handleChange} renderAnexo={renderAnexo} />
                        <SecaoPessoaJuridica
                            form={form}
                            onChange={handleChange}
                            renderAnexo={renderAnexo}
                            possuiPjVinculada={Boolean(clienteAtual?.pjId)}
                        />
                        <SecaoContatos form={form} onChange={handleChange} />
                        <SecaoEndereco form={form} onChange={handleChange} buscandoCep={buscandoCep} onCepBlur={buscarCep} />

                        <div className="cliente-acoes-form">
                            <button type="button" className="vital-btn vital-btn-ghost" onClick={limpar} disabled={salvando}>
                                Limpar Campos
                            </button>
                            <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                                {etapaSalvamento
                                    ?? (modoEdicao ? '💾 Salvar Alterações do Cliente' : '✓ Concluir Cadastro de Cliente')}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </MainLayout>
    );
};

export default CadastrarCliente;
