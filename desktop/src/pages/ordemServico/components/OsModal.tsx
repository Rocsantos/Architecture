import React, { useEffect, useId, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Modal } from '../../../components/ui/Modal';
import { useAuth } from '../../../services/auth.context';
import { ISituacao, situacoesListar } from '../../../services/catalogos.service';
import { osBuscarPorId, OrdemServicoResponse } from '../../../services/ordensServico.service';
import { CARGO_ADMIN, pode } from '../../../services/permissoes.service';
import { formatarDataBR } from '../../../utils/formatters';
import { useOsForm } from '../hooks/useOsForm';
import { participaDaOs } from '../os.situacao';
import { DocumentosOsPainel } from './DocumentosOsPainel';
import { SecaoClienteOs, SecaoDadosOs, SecaoPrazosOs, SecaoProjetoOs, SecaoServicosOs } from './SecoesOs';
import { SituacaoOsPainel } from './SituacaoOsPainel';
import { TagsOsPainel } from './TagsOsPainel';

interface OsModalProps {
    /** OS existente: formulário, situação, tags e documentos */
    osId?: number;
    /** OS nova: nasce no projeto, opcionalmente numa etapa da linha do tempo */
    novaNoProjeto?: { projetoId: number; linhaDoTempoId?: number | null };
    onFechar: () => void;
    /** A OS foi criada ou mudou (dados, situação, tags, documentos): a tela de trás recarrega */
    onAlterada?: () => void;
}

type Aba = 'dados' | 'acompanhamento' | 'documentos';

/**
 * Ordem de serviço em modal (ADR 014), no lugar da página de cadastro e edição e da ficha antiga.
 * Abre do fluxograma do projeto, das listas, do Kanban, da linha do tempo e do painel de prazos.
 */
export const OsModal: React.FC<OsModalProps> = ({ osId: osIdInicial, novaNoProjeto, onFechar, onAlterada }) => {
    const { user } = useAuth();
    const idFormulario = useId();
    const [osId, setOsId] = useState<number | null>(osIdInicial ?? null);
    const [aba, setAba] = useState<Aba>('dados');
    const [aviso, setAviso] = useState<string | null>(null);
    const [erroAcao, setErroAcao] = useState<string | null>(null);
    const [situacoes, setSituacoes] = useState<ISituacao[]>([]);

    const {
        form, handleChange, osAtual, modoEdicao, projeto, etapas, cliente, selecionarCliente, catalogos, usuarioLogadoId,
        carregando, erroCarregamento, recarregar, salvando, status, fecharStatus,
        alterarTrava, adicionarServico, alterarServico, removerServico, submit,
    } = useOsForm(osId, osId === null ? novaNoProjeto?.projetoId ?? null : null, {
        linhaDoTempoId: novaNoProjeto?.linhaDoTempoId ?? null,
        // Cadastrada, a OS continua na modal, agora em edição, para anexar os documentos
        onCriado: os => {
            setOsId(os.id);
            setAviso(`Ordem de Serviço #${os.id} cadastrada. Anexe os documentos na aba Documentos.`);
            onAlterada?.();
        },
    });

    // Ficha para situação, tags e documentos: muda sem recarregar o formulário em edição
    const [detalhes, setDetalhes] = useState<OrdemServicoResponse | null>(null);
    useEffect(() => setDetalhes(osAtual), [osAtual]);
    useEffect(() => {
        situacoesListar().then(setSituacoes).catch(() => setSituacoes([]));
    }, []);

    const fichaAtualizada = async (nova?: OrdemServicoResponse) => {
        setErroAcao(null);
        try {
            setDetalhes(nova ?? (osId ? await osBuscarPorId(osId) : null));
            onAlterada?.();
        } catch (err) {
            setErroAcao(err instanceof Error ? err.message : String(err));
        }
    };

    const salvar = async (evento: React.FormEvent) => {
        await submit(evento);
        if (modoEdicao) onAlterada?.();
    };

    const podeSalvar = modoEdicao ? pode(user, 'OS', 'editar') : pode(user, 'OS', 'criar');
    const ehAdmin = user?.cargo?.nome === CARGO_ADMIN;
    const participa = detalhes ? participaDaOs(detalhes, user?.id, pode(user, 'OS', 'editar')) : false;

    const conteudo = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>{osId ? 'Carregando a Ordem de Serviço...' : 'Carregando usuários, situações e tipos de serviço...'}</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return (
                <div className="estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível abrir a Ordem de Serviço</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={recarregar}>🔄 Tentar Novamente</button>
                </div>
            );
        }
        return (
            <>
                {aviso && <Alert type="success" onClose={() => setAviso(null)}>{aviso}</Alert>}
                {status && <Alert type={status.type} onClose={fecharStatus}>{status.message}</Alert>}
                {erroAcao && <Alert type="error" onClose={() => setErroAcao(null)}>{erroAcao}</Alert>}

                {modoEdicao && (
                    <div className="os-abas" role="tablist" aria-label="Partes da Ordem de Serviço">
                        {([
                            ['dados', '📋 Dados'],
                            ['acompanhamento', '🚦 Situação e tags'],
                            ['documentos', `📂 Documentos (${detalhes?.documentos?.length ?? 0})`],
                        ] as [Aba, string][]).map(([chave, rotulo]) => (
                            <button key={chave} type="button" role="tab" aria-selected={aba === chave}
                                className={`os-aba${aba === chave ? ' is-ativa' : ''}`} onClick={() => setAba(chave)}>
                                {rotulo}
                            </button>
                        ))}
                    </div>
                )}

                {aba === 'dados' && (
                    <form id={idFormulario} onSubmit={salvar}>
                        <fieldset className="os-fieldset" disabled={!podeSalvar || salvando}>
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
                            />
                            <label className="checkbox-label os-trava" title={ehAdmin ? undefined : 'Só o ADMIN muda esta opção'}>
                                <input
                                    type="checkbox"
                                    checked={form.exigeDocumento}
                                    onChange={e => alterarTrava(e.target.checked)}
                                    disabled={!ehAdmin}
                                />
                                🔒 Só pode ser concluída com algum documento anexado{!ehAdmin && ' (definido pelo ADMIN)'}
                            </label>
                        </fieldset>
                        {modoEdicao && osAtual && (
                            <p className="cel-sub" style={{ marginTop: '0.75rem' }}>Criada em {formatarDataBR(osAtual.dataCriacao)}</p>
                        )}
                    </form>
                )}

                {aba === 'acompanhamento' && detalhes && (
                    <div className="ficha-blocos">
                        <div className="ficha-bloco">
                            <h4>🚦 Situação</h4>
                            <SituacaoOsPainel
                                os={detalhes}
                                situacoes={situacoes}
                                usuarioId={user?.id}
                                podeAlterar={participa}
                                onAlterada={() => fichaAtualizada()}
                                onErro={setErroAcao}
                            />
                        </div>
                        <div className="ficha-bloco">
                            <h4>🏷️ Tags</h4>
                            <TagsOsPainel os={detalhes} podeAlterar={participa} onAlterada={() => fichaAtualizada()} onErro={setErroAcao} />
                        </div>
                    </div>
                )}

                {aba === 'documentos' && detalhes && <DocumentosOsPainel os={detalhes} onAtualizada={fichaAtualizada} />}
            </>
        );
    };

    return (
        <Modal
            titulo={modoEdicao && osAtual ? `Ordem de Serviço #${osAtual.id} — ${osAtual.titulo}` : 'Nova Ordem de Serviço'}
            larguraMaxima="1000px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Fechar</button>
                    {aba === 'dados' && podeSalvar && !carregando && !erroCarregamento && (
                        <button type="submit" form={idFormulario} className="vital-btn vital-btn-primary" disabled={salvando}>
                            {salvando ? 'Salvando...' : modoEdicao ? '💾 Salvar alterações' : '✓ Cadastrar OS'}
                        </button>
                    )}
                </>
            }
        >
            {conteudo()}
        </Modal>
    );
};
