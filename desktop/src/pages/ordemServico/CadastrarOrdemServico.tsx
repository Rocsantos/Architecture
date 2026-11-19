import React from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import { pode } from '../../services/permissoes.service';
import { useOsForm } from './hooks/useOsForm';
import { SecaoClienteOs, SecaoDadosOs, SecaoPrazosOs, SecaoProjetoOs, SecaoServicosOs } from './components/SecoesOs';

interface CadastrarOrdemServicoProps {
    onNavigate?: (view: string) => void;
}

/** Estado de navegação usado para exibir a mensagem de sucesso após o cadastro */
interface EstadoRotaOs {
    mensagem?: string;
}

export const CadastrarOrdemServico: React.FC<CadastrarOrdemServicoProps> = ({ onNavigate }) => {
    // Cadastro: /projetos/:projetoId/os/cadastrar. Edição: /os/:id/editar
    const { id, projetoId: projetoParam } = useParams<{ id: string; projetoId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    // Nova OS aberta num card da linha do tempo: /projetos/:projetoId/os/cadastrar?linhaDoTempoId=
    const [busca] = useSearchParams();
    const linhaDoTempoId = Number(busca.get('linhaDoTempoId')) || null;
    const { user } = useAuth();

    // /os/cadastrar → null; /os/:id/editar → id numérico (NaN se inválido)
    const osId = id === undefined ? null : Number(id);
    const projetoId = projetoParam === undefined ? null : Number(projetoParam);
    const valido = (n: number | null) => n === null || (Number.isInteger(n) && n > 0);
    const idInvalido = !valido(osId) || !valido(projetoId);

    const {
        form, handleChange, osAtual, modoEdicao, projeto, etapas, cliente, selecionarCliente, catalogos, usuarioLogadoId,
        carregando, erroCarregamento, recarregar, salvando, status, fecharStatus,
        adicionarServico, alterarServico, removerServico, submit, limpar,
    } = useOsForm(idInvalido ? null : osId, idInvalido ? null : projetoId, {
        mensagemInicial: (location.state as EstadoRotaOs | null)?.mensagem,
        linhaDoTempoId,
        onCriado: os => {
            const estado: EstadoRotaOs = { mensagem: `Ordem de Serviço #${os.id} cadastrada com sucesso!` };
            navigate(montarCaminho('editar-os', { id: os.id }), { replace: true, state: estado });
        },
    });

    const voltar = () => onNavigate?.(projeto ? montarCaminho('detalhe-projeto', { id: projeto.id }) : 'listar-os');
    const novaOs = () => projeto && navigate(montarCaminho('cadastrar-os', { projetoId: projeto.id }));

    const renderConteudo = () => {
        if (idInvalido) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Endereço inválido</h3>
                    <p>"{id ?? projetoParam}" não é um número válido.</p>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={() => onNavigate?.('projetos')}>Ver Projetos</button>
                </div>
            );
        }

        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>{osId ? 'Carregando Ordem de Serviço...' : 'Carregando usuários, situações e tipos de serviço...'}</p>
                </div>
            );
        }

        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível abrir o formulário</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={recarregar}>🔄 Tentar Novamente</button>
                </div>
            );
        }

        return (
            <form onSubmit={submit} className="cliente-form">
                {projeto
                    ? <SecaoProjetoOs projeto={projeto} etapas={etapas} form={form} onChange={handleChange} />
                    : <SecaoClienteOs form={form} onChange={handleChange} cliente={cliente} onSelecionarCliente={selecionarCliente} />}
                <SecaoDadosOs form={form} onChange={handleChange} catalogos={catalogos} usuarioLogadoId={usuarioLogadoId} modoEdicao={modoEdicao} />
                <SecaoPrazosOs form={form} onChange={handleChange} modoEdicao={modoEdicao} />
                <SecaoServicosOs
                    servicos={form.servicos}
                    tiposServico={catalogos.tiposServico}
                    onAdicionar={adicionarServico}
                    onAlterar={alterarServico}
                    onRemover={removerServico}
                    onCadastrarTipo={pode(user, 'TIPO_SERVICO', 'criar') ? () => onNavigate?.('cadastrar-tipo-servico') : undefined}
                />

                <div className="cliente-acoes-form">
                    {modoEdicao ? (
                        <span className="cel-sub">
                            Criada em {new Date(osAtual!.dataCriacao).toLocaleString('pt-BR')}
                        </span>
                    ) : (
                        <button type="button" className="vital-btn vital-btn-ghost" onClick={limpar} disabled={salvando}>
                            Limpar Campos
                        </button>
                    )}
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando
                            ? 'Salvando Ordem de Serviço...'
                            : modoEdicao ? '💾 Salvar Alterações' : '✓ Cadastrar Ordem de Serviço'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView="servicos" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1050px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Serviços & Projetos • Ordens de Serviço</span>
                        <h1 className="welcome-title">
                            {modoEdicao ? `Editar Ordem de Serviço #${osAtual?.id}` : 'Nova Ordem de Serviço'}
                        </h1>
                        <p className="welcome-subtitle">
                            {modoEdicao
                                ? 'Alterações nos serviços substituem a lista atual: itens removidos são desativados.'
                                : 'A OS nasce no projeto, com o cliente e o imóvel do contrato. O checklist vem das etapas dos serviços.'}
                        </p>
                    </div>

                    <div className="cliente-header-acoes">
                        {modoEdicao && projeto && pode(user, 'OS', 'criar') && (
                            <button type="button" className="vital-btn vital-btn-secondary" onClick={novaOs}>
                                + Nova OS no projeto
                            </button>
                        )}
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={voltar}>
                            {projeto ? '← Ver Projeto' : '← Ver Ordens de Serviço'}
                        </button>
                    </div>
                </header>

                {status && (
                    <Alert type={status.type} onClose={fecharStatus}>
                        {status.message}
                    </Alert>
                )}

                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default CadastrarOrdemServico;
