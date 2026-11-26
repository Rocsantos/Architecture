import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { CampoSelect, CampoTextarea, CampoTexto } from '../../components/ui/form/Campos';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { montarCaminho } from '../../routes/paths';
import { formatarCnpj } from '../../utils/formatters';
import { ImovelModal } from '../imovel/components/ImovelModal';
import { descreverImovel } from '../ordemServico/clienteSelecionado';
import { SeletorCliente } from '../ordemServico/components/SeletorCliente';
import { ChecklistTiposServico } from './components/ChecklistTiposServico';
import { LIMITE_OBSERVACAO, LIMITE_TITULO, sugerirModelo, tiposMarcados } from './contrato.form';
import { useContratoForm } from './hooks/useContratoForm';

interface CadastrarContratoProps {
    onNavigate?: (view: string) => void;
}

export const CadastrarContrato: React.FC<CadastrarContratoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const [busca] = useSearchParams();
    const contratoId = id === undefined ? null : Number(id);
    // Contrato que nasce de um briefing (ADR 016): /contratos/cadastrar?briefing=ID
    const briefingId = contratoId === null && busca.get('briefing') ? Number(busca.get('briefing')) : null;
    const modoEdicao = contratoId !== null;
    const abrirContrato = (salvoId: number) => onNavigate?.(montarCaminho('detalhe-contrato', { id: salvoId }));
    const voltar = () => (contratoId === null ? onNavigate?.('contratos') : abrirContrato(contratoId));

    const {
        tipos, modelos, form, cliente, assinado, modeloEscolhido, carregando, erroCarregamento, recarregar,
        salvando, erro, fecharErro, aviso, fecharAviso, origem, selecionarCliente, alterar, escolherModelo, alternarPai,
        alternarFilho, alternarImovel, moverImovel, copiarServicos, arvore, contextoImovel, cadastrarImovel, submit,
    } = useContratoForm(contratoId, briefingId, abrirContrato);
    const [novoImovel, setNovoImovel] = useState(false);

    const sugerido = sugerirModelo(tiposMarcados(form), modelos);
    // Empresa contratante que deixou de ser do cliente continua aparecendo no contrato
    const empresaFora = form.pjId !== '' && !cliente?.empresas.some(e => String(e.id) === form.pjId);
    const modeloFora = form.modeloContratoId !== '' && !modelos.some(m => String(m.id) === form.modeloContratoId);
    const descricaoDoImovel = (imovelId: number) => {
        const imovel = cliente?.imoveis.find(i => i.id === imovelId);
        // Um imóvel desativado depois de usado continua aparecendo no contrato
        return imovel ? descreverImovel(imovel) : `Imóvel nº ${imovelId} (desativado no cliente)`;
    };

    const renderImoveis = () => {
        if (!cliente) return <p className="cel-sub">Escolha o cliente para ver os imóveis dele.</p>;
        return (
            <>
                <div className="imoveis-escolha">
                    {cliente.imoveis.length === 0 && <p className="cel-sub">O cliente não tem imóveis cadastrados.</p>}
                    {cliente.imoveis.map(imovel => (
                        <label key={imovel.id} className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={form.imoveis.some(i => i.imovelId === imovel.id)}
                                onChange={() => alternarImovel(imovel.id)}
                                disabled={assinado}
                            />
                            {descreverImovel(imovel)}
                        </label>
                    ))}
                    {!assinado && (
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => setNovoImovel(true)}>
                            + Novo imóvel
                        </button>
                    )}
                </div>

                {form.imoveis.map((item, indice) => (
                    <div key={item.imovelId} className="imovel-contrato-bloco">
                        <div className="imovel-contrato-cabecalho">
                            <div>
                                <strong>Imóvel {indice + 1}</strong>
                                {indice === 0 && form.imoveis.length > 1 && <span className="cel-sub"> · usado em {'{{imovel.*}}'}</span>}
                                <div className="cel-sub">{descricaoDoImovel(item.imovelId)}</div>
                            </div>
                            {!assinado && (
                                <div className="cel-acoes">
                                    {indice > 0 && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => copiarServicos(item.imovelId)}
                                            title="Marca os mesmos serviços do imóvel 1">
                                            Mesmos serviços do imóvel 1
                                        </button>
                                    )}
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => moverImovel(item.imovelId, -1)}
                                        disabled={indice === 0} aria-label="Subir o imóvel">↑</button>
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => moverImovel(item.imovelId, 1)}
                                        disabled={indice === form.imoveis.length - 1} aria-label="Descer o imóvel">↓</button>
                                </div>
                            )}
                        </div>
                        {tipos.length === 0 ? (
                            <p className="cel-sub">Nenhum tipo de serviço cadastrado.</p>
                        ) : (
                            <ChecklistTiposServico
                                arvore={arvore}
                                marcados={item.tiposServicoIds}
                                desabilitado={assinado}
                                onAlternarPai={no => alternarPai(item.imovelId, no)}
                                onAlternarFilho={tipoId => alternarFilho(item.imovelId, tipoId)}
                            />
                        )}
                    </div>
                ))}
            </>
        );
    };

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando contrato...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o formulário</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" onClick={recarregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }
        return (
            <form onSubmit={submit} className="cliente-form">
                {assinado && (
                    <Alert type="info" title="Contrato assinado">
                        Só o título e a observação podem mudar. Outras mudanças entram por um aditivo, na tela do contrato.
                    </Alert>
                )}
                {origem && (
                    <Alert type={origem.pendentes.length ? 'warning' : 'info'} title={`A partir do briefing nº ${origem.briefingId}`}>
                        Cliente, imóveis e serviços vieram do briefing. As respostas dele podem entrar no texto com {'{{briefing.chave}}'}.
                        {origem.pendentes.length > 0 && ` Ainda sem imóvel do cadastro: ${origem.pendentes.join(', ')}. Crie os imóveis na tela do briefing.`}
                    </Alert>
                )}

                <SecaoCard
                    titulo="👤 Cliente e Contratante"
                    descricao="Em nome de empresa, ela precisa ser do cliente e ter representante legal."
                >
                    <SeletorCliente selecionado={cliente} onSelecionar={selecionarCliente} desabilitado={assinado} />
                    {cliente && (
                        <div className="form-grid" style={{ marginTop: '1.25rem' }}>
                            <CampoSelect
                                label={cliente.pessoaFisica ? 'Contratante' : 'Empresa contratante *'}
                                largo
                                value={form.pjId}
                                onChange={e => alterar('pjId', e.target.value)}
                                disabled={assinado}
                                opcoes={[
                                    cliente.pessoaFisica
                                        ? { value: '', label: `${cliente.pessoaFisica.nome} (pessoa física)` }
                                        : { value: '', label: cliente.empresas.length ? 'Selecione a empresa...' : 'Cliente sem empresas cadastradas' },
                                    ...cliente.empresas.map(e => ({
                                        value: e.id,
                                        label: `${e.razaoSocial} — CNPJ ${formatarCnpj(e.cnpj)}${e.representante === null ? ' (sem representante legal)' : ''}`,
                                    })),
                                    ...(empresaFora ? [{ value: form.pjId, label: 'Empresa atual (desvinculada do cliente)' }] : []),
                                ]}
                            />
                        </div>
                    )}
                </SecaoCard>

                <SecaoCard
                    titulo="🏠 Imóveis e Serviços"
                    descricao="Marque os imóveis do contrato e, em cada um, os serviços contratados. Marcar um serviço marca os de baixo dele. Na assinatura, as etapas dos serviços de cada imóvel viram a linha do tempo do projeto."
                >
                    {renderImoveis()}
                </SecaoCard>

                <SecaoCard titulo="📄 Contrato" descricao="O modelo padrão do primeiro serviço marcado é sugerido e pode ser trocado.">
                    <div className="form-grid">
                        <CampoTexto
                            label="Título *"
                            largo
                            value={form.titulo}
                            maxLength={LIMITE_TITULO}
                            placeholder="Ex: Reforma da residência — Rua das Flores"
                            onChange={e => alterar('titulo', e.target.value)}
                        />
                        <CampoSelect
                            label="Modelo de contrato *"
                            largo
                            value={form.modeloContratoId}
                            onChange={e => escolherModelo(e.target.value)}
                            disabled={assinado}
                            opcoes={[
                                { value: '', label: modelos.length ? 'Selecione...' : 'Nenhum modelo cadastrado' },
                                ...modelos.map(m => ({
                                    value: m.id,
                                    label: `${m.titulo} — ${m.tipoServico.titulo}${m.padrao ? ' (padrão)' : ''}`,
                                })),
                                ...(modeloFora ? [{ value: form.modeloContratoId, label: 'Modelo atual (desativado)' }] : []),
                            ]}
                            extra={!assinado && modeloEscolhido && sugerido && String(sugerido.id) !== form.modeloContratoId && (
                                <button
                                    type="button"
                                    className="vital-btn vital-btn-sm vital-btn-ghost"
                                    style={{ marginTop: '0.4rem' }}
                                    onClick={() => escolherModelo(String(sugerido.id))}
                                >
                                    Usar o sugerido: {sugerido.titulo}
                                </button>
                            )}
                        />
                        <CampoTextarea
                            label="Observação"
                            largo
                            value={form.observacao}
                            maxLength={LIMITE_OBSERVACAO}
                            placeholder="Anotação interna. Não entra no texto do contrato."
                            onChange={e => alterar('observacao', e.target.value)}
                        />
                    </div>
                </SecaoCard>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={voltar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="submit" disabled={salvando} className="vital-btn vital-btn-primary">
                        {salvando ? 'Salvando Contrato...' : 'Salvar Contrato'}
                    </button>
                </div>
            </form>
        );
    };

    return (
        <MainLayout currentView={modoEdicao ? 'editar-contrato' : 'cadastrar-contrato'} onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1000px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos</span>
                        <h1 className="welcome-title">{modoEdicao ? `Editar Contrato nº ${contratoId}` : 'Novo Contrato'}</h1>
                        {!modoEdicao && (
                            <p className="welcome-subtitle">O contrato nasce em rascunho. O texto é gerado depois, na tela do contrato.</p>
                        )}
                    </div>
                </header>
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}
                {aviso && <Alert type="warning" onClose={fecharAviso}>{aviso}</Alert>}
                {renderConteudo()}
            </div>

            {novoImovel && cliente && contextoImovel && (
                <ImovelModal
                    contexto={contextoImovel}
                    imoveisDoCliente={cliente.imoveis.map(i => i.id)}
                    rotuloConfirmar="Salvar imóvel"
                    onFechar={() => setNovoImovel(false)}
                    onConfirmar={async resultado => {
                        await cadastrarImovel(resultado);
                        setNovoImovel(false);
                    }}
                />
            )}
        </MainLayout>
    );
};

export default CadastrarContrato;
