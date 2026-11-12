import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { SecaoCard } from '../../components/ui/form/SecaoCard';
import { montarCaminho } from '../../routes/paths';
import { abrirArquivo } from '../../services/arquivos.service';
import { useAuth } from '../../services/auth.context';
import {
    contratoBuscarPorId,
    contratoDeletar,
    contratoGerarPdf,
    ContratoResponse,
    DocumentoSelado,
    nomeClienteContrato,
    rotuloSelado,
} from '../../services/contratos.service';
import { CampoMesclagem, modeloContratoBuscarCampos } from '../../services/modelosContrato.service';
import { nomeDoCliente } from '../../services/clientes.service';
import { pode } from '../../services/permissoes.service';
import { formatarCnpj, formatarCpf, formatarDataBR } from '../../utils/formatters';
import { descreverImovel } from '../ordemServico/clienteSelecionado';
import { EnviarAssinadoModal } from './components/EnviarAssinadoModal';
import { NovaVersaoModal } from './components/NovaVersaoModal';
import { NovoAditivoModal } from './components/NovoAditivoModal';
import { PROXIMO_PASSO, SituacaoContratoBadge } from './components/SituacaoContratoBadge';
import { TabelaSelados } from './components/TabelaSelados';
import { TextoSeladoModal } from './components/TextoSeladoModal';

interface DetalheContratoProps {
    onNavigate?: (view: string) => void;
}

type Feedback = { type: 'success' | 'error'; message: string };

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

export const DetalheContrato: React.FC<DetalheContratoProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const contratoId = Number(id);
    const { user } = useAuth();
    const podeEditar = pode(user, 'CONTRATO', 'editar');
    const podeExcluir = pode(user, 'CONTRATO', 'excluir');

    const [contrato, setContrato] = useState<ContratoResponse | null>(null);
    const [campos, setCampos] = useState<CampoMesclagem[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<Feedback | null>(null);

    const [novaVersao, setNovaVersao] = useState(false);
    const [novoAditivo, setNovoAditivo] = useState(false);
    const [textoAberto, setTextoAberto] = useState<DocumentoSelado | null>(null);
    const [paraAssinar, setParaAssinar] = useState<DocumentoSelado | null>(null);
    const [paraRegerar, setParaRegerar] = useState<DocumentoSelado | null>(null);
    const [ocupadoId, setOcupadoId] = useState<number | null>(null);
    const [desativar, setDesativar] = useState(false);
    const [desativando, setDesativando] = useState(false);

    const carregar = useCallback(async () => {
        setErro(null);
        try {
            setContrato(await contratoBuscarPorId(contratoId));
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [contratoId]);

    useEffect(() => {
        carregar();
        // Sem a lista de campos, o editor só não mostra o painel lateral
        modeloContratoBuscarCampos().then(setCampos).catch(() => setCampos([]));
    }, [carregar]);

    const abrir = async (caminho: string) => {
        try {
            await abrirArquivo(caminho);
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        }
    };

    const gerarPdf = async (selado: DocumentoSelado) => {
        if (!contrato) return;
        setParaRegerar(null);
        setOcupadoId(selado.item.id);
        try {
            const caminho = await contratoGerarPdf(contrato, selado);
            setFeedback({ type: 'success', message: `PDF da ${rotuloSelado(selado).toLowerCase()} gravado em ${caminho}` });
            await carregar();
        } catch (err) {
            setFeedback({ type: 'error', message: `Não foi possível gerar o PDF: ${mensagemDe(err)}` });
        } finally {
            setOcupadoId(null);
        }
    };

    // Gerar de novo substitui o arquivo na pasta do cliente: pede confirmação antes
    const pedirPdf = (selado: DocumentoSelado) => (selado.item.documento ? setParaRegerar(selado) : gerarPdf(selado));

    const confirmarDesativacao = async () => {
        setDesativando(true);
        try {
            await contratoDeletar(contratoId);
            onNavigate?.('contratos');
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
            setDesativar(false);
            setDesativando(false);
        }
    };

    const concluir = (mensagem: string) => {
        setNovaVersao(false);
        setNovoAditivo(false);
        setParaAssinar(null);
        setFeedback({ type: 'success', message: mensagem });
        carregar();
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
        if (erro || !contrato) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o contrato</h3>
                    <p>{erro}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">
                        🔄 Tentar Novamente
                    </button>
                </div>
            );
        }

        const assinado = contrato.situacao.codigo === 'ASSINADO';
        const ultimaVersao = contrato.versoes[0] ?? null;
        const versoes: DocumentoSelado[] = contrato.versoes.map(item => ({ tipo: 'versao', item }));
        const aditivos: DocumentoSelado[] = contrato.aditivos.map(item => ({ tipo: 'aditivo', item }));
        const { cliente } = contrato;

        return (
            <>
                <Alert type={assinado ? 'success' : 'info'}>{PROXIMO_PASSO[contrato.situacao.codigo]}</Alert>

                <div className="dashboard-panel-card secao-card">
                    <div className="ficha-grid contrato-dados">
                        <div className="form-span-2"><strong>Contratante:</strong> {nomeClienteContrato(contrato)}</div>
                        {contrato.pj ? (
                            <>
                                <div><strong>CNPJ:</strong> {formatarCnpj(contrato.pj.cnpj)}</div>
                                <div>
                                    <strong>Representante:</strong>{' '}
                                    {contrato.pj.representante?.nome ?? 'não informado — cadastre na ficha do cliente para gerar a versão'}
                                </div>
                                <div className="form-span-2"><strong>Cliente:</strong> {nomeDoCliente(cliente)}</div>
                            </>
                        ) : (
                            cliente.pf && <div><strong>CPF:</strong> {formatarCpf(cliente.pf.cpf)}</div>
                        )}
                        <div><strong>E-mail:</strong> {cliente.email || '—'}</div>
                        <div className="form-span-2"><strong>Imóvel:</strong> {descreverImovel(contrato.imovel)}</div>
                        <div className="form-span-2">
                            <strong>Serviços:</strong>{' '}
                            {contrato.tiposServico.map(t => (
                                <span key={t.tipoServicoId} className="badge-tipo contrato-servico">{t.tipoServico.titulo}</span>
                            ))}
                        </div>
                        <div><strong>Modelo:</strong> {contrato.modelo.titulo}</div>
                        <div><strong>Criado em:</strong> {formatarDataBR(contrato.criadoEm)}</div>
                        {contrato.observacao && <div className="form-span-2"><strong>Observação:</strong> {contrato.observacao}</div>}
                    </div>
                </div>

                <SecaoCard
                    titulo="📑 Versões"
                    descricao="Cada versão é um retrato selado do texto. Só a última pode receber o PDF assinado."
                    acao={podeEditar && !assinado && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => setNovaVersao(true)}>
                            + Nova versão
                        </button>
                    )}
                >
                    {versoes.length === 0 ? (
                        <p className="cel-sub">Nenhuma versão gerada.</p>
                    ) : (
                        <TabelaSelados
                            itens={versoes}
                            ocupadoId={ocupadoId}
                            onVerTexto={setTextoAberto}
                            onAbrir={abrir}
                            onGerarPdf={podeEditar ? pedirPdf : undefined}
                            podeAssinar={s => !assinado && s.item.id === ultimaVersao?.id}
                            onEnviarAssinado={podeEditar ? setParaAssinar : undefined}
                        />
                    )}
                </SecaoCard>

                {(assinado || aditivos.length > 0) && (
                    <SecaoCard
                        titulo="📎 Aditivos"
                        descricao="Mudanças depois da assinatura. Cada aditivo é selado e assinado à parte."
                        acao={podeEditar && assinado && (
                            <button type="button" className="vital-btn vital-btn-primary" onClick={() => setNovoAditivo(true)}>
                                + Novo aditivo
                            </button>
                        )}
                    >
                        {aditivos.length === 0 ? (
                            <p className="cel-sub">Nenhum aditivo.</p>
                        ) : (
                            <TabelaSelados
                                itens={aditivos}
                                ocupadoId={ocupadoId}
                                onVerTexto={setTextoAberto}
                                onAbrir={abrir}
                                onGerarPdf={podeEditar ? pedirPdf : undefined}
                                podeAssinar={() => true}
                                onEnviarAssinado={podeEditar ? setParaAssinar : undefined}
                            />
                        )}
                    </SecaoCard>
                )}

                {novaVersao && (
                    <NovaVersaoModal
                        contratoId={contrato.id}
                        ultimaVersao={ultimaVersao}
                        campos={campos}
                        onFechar={() => setNovaVersao(false)}
                        onSelada={v => concluir(`Versão ${v.numero} selada. Gere o PDF para coletar a assinatura.`)}
                    />
                )}
                {novoAditivo && (
                    <NovoAditivoModal
                        contratoId={contrato.id}
                        proximoNumero={(contrato.aditivos[0]?.numero ?? 0) + 1}
                        campos={campos}
                        onFechar={() => setNovoAditivo(false)}
                        onSelado={a => concluir(`Aditivo ${a.numero} selado.`)}
                    />
                )}
                {paraAssinar && (
                    <EnviarAssinadoModal
                        contrato={contrato}
                        selado={paraAssinar}
                        onFechar={() => setParaAssinar(null)}
                        onEnviado={() => concluir(`Assinatura registrada: ${rotuloSelado(paraAssinar)}.`)}
                    />
                )}
                {textoAberto && <TextoSeladoModal selado={textoAberto} onFechar={() => setTextoAberto(null)} />}
                {paraRegerar && (
                    <ConfirmacaoModal
                        titulo="Gerar o PDF de novo"
                        rotuloConfirmar="Sim, Substituir"
                        processando={false}
                        onConfirmar={() => gerarPdf(paraRegerar)}
                        onCancelar={() => setParaRegerar(null)}
                    >
                        O arquivo <strong>{paraRegerar.item.documento?.localizado}</strong> será substituído por um PDF novo do mesmo
                        texto selado.
                    </ConfirmacaoModal>
                )}
                {desativar && (
                    <ConfirmacaoModal
                        titulo="Desativar contrato"
                        rotuloConfirmar="Sim, Desativar"
                        rotuloProcessando="Desativando..."
                        processando={desativando}
                        onConfirmar={confirmarDesativacao}
                        onCancelar={() => setDesativar(false)}
                    >
                        Deseja desativar o contrato <strong>nº {contrato.id} — {contrato.titulo}</strong>?
                        {assinado && <> Ele está <strong>assinado</strong>.</>} O contrato some das listas, mas as versões, os aditivos
                        e os PDFs continuam guardados.
                    </ConfirmacaoModal>
                )}
            </>
        );
    };

    return (
        <MainLayout currentView="detalhe-contrato" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1200px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Nº {contratoId}</span>
                        <h1 className="welcome-title">
                            {contrato ? contrato.titulo : `Contrato nº ${contratoId}`}{' '}
                            {contrato && <SituacaoContratoBadge situacao={contrato.situacao} />}
                        </h1>
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" className="vital-btn vital-btn-ghost" onClick={() => onNavigate?.('contratos')}>
                            ← Contratos
                        </button>
                        {contrato?.projeto?.ativo && pode(user, 'PROJETO', 'ver') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-primary"
                                onClick={() => onNavigate?.(montarCaminho('detalhe-projeto', { id: contrato.projeto!.id }))}
                            >
                                🏗️ Abrir projeto nº {contrato.projeto.id}
                            </button>
                        )}
                        {contrato?.situacao.codigo === 'ASSINADO' && !contrato.projeto && pode(user, 'PROJETO', 'criar') && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-primary"
                                onClick={() => onNavigate?.(montarCaminho('cadastrar-projeto', { contratoId: contrato.id }))}
                            >
                                🏗️ Criar projeto
                            </button>
                        )}
                        {contrato && podeEditar && (
                            <button
                                type="button"
                                className="vital-btn vital-btn-secondary"
                                onClick={() => onNavigate?.(montarCaminho('editar-contrato', { id: contrato.id }))}
                            >
                                ✏️ Editar
                            </button>
                        )}
                        {contrato && podeExcluir && (
                            <button type="button" className="vital-btn vital-btn-danger-soft" onClick={() => setDesativar(true)}>
                                🗑️ Desativar
                            </button>
                        )}
                    </div>
                </header>

                {feedback && (
                    <Alert type={feedback.type} onClose={() => setFeedback(null)}>
                        {feedback.message}
                    </Alert>
                )}

                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default DetalheContrato;
