import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import MainLayout from '../../components/layouts/MainLayout';
import { Alert } from '../../components/ui/Alert';
import { ConfirmacaoModal } from '../../components/ui/ConfirmacaoModal';
import { CampoTexto } from '../../components/ui/form/Campos';
import { montarCaminho } from '../../routes/paths';
import { useAuth } from '../../services/auth.context';
import {
    briefingAtualizar,
    briefingBuscarPorId,
    briefingCriarImoveis,
    BriefingResponse,
    briefingSalvarRespostas,
    nomeDoBriefing,
} from '../../services/briefings.service';
import { pode } from '../../services/permissoes.service';
import { formatarDataBR } from '../../utils/formatters';
import { camposDoBriefing, paraPayload, RespostasNaTela, respostasNaTela } from './briefing.respostas';
import { FormularioBriefing } from './components/FormularioBriefing';
import { RelatorioBriefingModal } from './components/RelatorioBriefingModal';

interface DetalheBriefingProps {
    onNavigate?: (view: string) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Briefing (ADR 016): o formulário copiado do modelo, preenchido pela equipe. Daqui saem o relatório em PDF,
 * na pasta do cliente, e o contrato, com os imóveis e os serviços do briefing.
 */
export const DetalheBriefing: React.FC<DetalheBriefingProps> = ({ onNavigate }) => {
    const { id } = useParams<{ id: string }>();
    const briefingId = Number(id);
    const { user } = useAuth();
    const podeEditar = pode(user, 'BRIEFING', 'editar') || pode(user, 'BRIEFING', 'criar');
    // O contrato nasce com imóveis criados a partir do briefing: exige Criar em Contratos e Criar ou Editar em Clientes
    const podeCriarContrato = pode(user, 'CONTRATO', 'criar') && (pode(user, 'CLIENTE', 'criar') || pode(user, 'CLIENTE', 'editar'));

    const [briefing, setBriefing] = useState<BriefingResponse | null>(null);
    const [respostas, setRespostas] = useState<RespostasNaTela>({});
    const [titulo, setTitulo] = useState('');
    const [data, setData] = useState('');
    const [alterado, setAlterado] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState<string | null>(null);
    const [salvando, setSalvando] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [relatorio, setRelatorio] = useState(false);
    const [confirmarContrato, setConfirmarContrato] = useState(false);

    const aplicar = (dados: BriefingResponse) => {
        setBriefing(dados);
        setRespostas(respostasNaTela(dados.respostas));
        setTitulo(dados.titulo);
        setData(dados.data.slice(0, 10));
        setAlterado(false);
    };

    const carregar = useCallback(async () => {
        setErroCarregamento(null);
        try {
            aplicar(await briefingBuscarPorId(briefingId));
        } catch (err) {
            setErroCarregamento(mensagemDe(err));
        } finally {
            setCarregando(false);
        }
    }, [briefingId]);

    useEffect(() => {
        carregar();
    }, [carregar]);

    const salvar = async () => {
        if (!briefing) return;
        if (!titulo.trim()) return setFeedback({ type: 'error', message: 'Informe o título do briefing.' });
        setSalvando(true);
        try {
            if (titulo.trim() !== briefing.titulo || data !== briefing.data.slice(0, 10)) {
                await briefingAtualizar(briefing.id, { titulo: titulo.trim(), data });
            }
            const salvo = await briefingSalvarRespostas(briefing.id, paraPayload(camposDoBriefing(briefing.campos), respostas));
            aplicar(salvo);
            setFeedback({ type: 'success', message: 'Briefing gravado.' });
        } catch (err) {
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    /** Cria os imóveis do cliente a partir dos endereços e abre o Novo Contrato já preenchido */
    const criarContrato = async () => {
        if (!briefing) return;
        setSalvando(true);
        try {
            const { imoveis } = await briefingCriarImoveis(briefing.id);
            const criados = imoveis.filter(i => i.criado).length;
            setConfirmarContrato(false);
            setFeedback({ type: 'success', message: `${criados} imóvel(is) criado(s) e ${imoveis.length - criados} reaproveitado(s).` });
            onNavigate?.(`${montarCaminho('cadastrar-contrato', {})}?briefing=${briefing.id}`);
        } catch (err) {
            setConfirmarContrato(false);
            setFeedback({ type: 'error', message: mensagemDe(err) });
        } finally {
            setSalvando(false);
        }
    };

    const renderConteudo = () => {
        if (carregando) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando briefing...</p>
                </div>
            );
        }
        if (erroCarregamento || !briefing) {
            return (
                <div className="dashboard-panel-card estado-lista">
                    <div className="estado-lista-icone">⚠️</div>
                    <h3>Não foi possível carregar o briefing</h3>
                    <p>{erroCarregamento}</p>
                    <button type="button" onClick={carregar} className="vital-btn vital-btn-primary">🔄 Tentar Novamente</button>
                </div>
            );
        }
        const deLead = !briefing.cliente;
        return (
            <>
                {deLead && (
                    <Alert type="info" title="Briefing de lead">
                        Converta o lead em cliente (tela Leads) para gravar o PDF na pasta dele e criar o contrato. O briefing passa ao cliente na conversão.
                    </Alert>
                )}
                {briefing.pendencias.length > 0 && (
                    <Alert type="warning" title="Obrigatórios sem resposta">
                        {briefing.pendencias.join(' · ')}
                    </Alert>
                )}

                <div className="dashboard-panel-card">
                    <div className="form-grid">
                        <CampoTexto label="Título *" value={titulo} maxLength={100} disabled={!podeEditar}
                            onChange={e => { setTitulo(e.target.value); setAlterado(true); }} />
                        <CampoTexto label="Data da conversa *" type="date" value={data} disabled={!podeEditar}
                            onChange={e => { setData(e.target.value); setAlterado(true); }} />
                    </div>
                    <p className="cel-sub">
                        {nomeDoBriefing(briefing)} · modelo {briefing.modelo.titulo} · criado por {briefing.criadoPor.username} em {formatarDataBR(briefing.criadoEm)}
                        {briefing.documento && ' · PDF gravado'}
                    </p>
                    {briefing.contratos.length > 0 && (
                        <div className="cel-acoes">
                            <span className="cel-sub">Contratos:</span>
                            {briefing.contratos.map(c => (
                                <button key={c.id} type="button" className="vital-btn vital-btn-sm vital-btn-ghost"
                                    onClick={() => onNavigate?.(montarCaminho('detalhe-contrato', { id: c.id }))}>
                                    nº {c.id} — {c.titulo}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="dashboard-panel-card">
                    <FormularioBriefing
                        campos={camposDoBriefing(briefing.campos)}
                        respostas={respostas}
                        onMudar={novas => { setRespostas(novas); setAlterado(true); }}
                        desabilitado={!podeEditar}
                    />
                </div>

                <div className="cliente-acoes-form">
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={() => setRelatorio(true)} disabled={salvando || alterado}
                        title={alterado ? 'Grave as respostas antes' : undefined}>
                        📄 Relatório
                    </button>
                    {podeCriarContrato && !deLead && (
                        <button type="button" className="vital-btn vital-btn-secondary" onClick={() => setConfirmarContrato(true)}
                            disabled={salvando || alterado || briefing.pendencias.length > 0}
                            title={alterado ? 'Grave as respostas antes' : briefing.pendencias.length ? 'Responda os obrigatórios antes' : undefined}>
                            📑 Criar contrato
                        </button>
                    )}
                    {podeEditar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={salvar} disabled={salvando || !alterado}>
                            {salvando ? 'Gravando...' : 'Gravar briefing'}
                        </button>
                    )}
                </div>

                {relatorio && (
                    <RelatorioBriefingModal briefing={briefing} podeGerarPdf={podeEditar} onPdfGerado={carregar} onFechar={() => setRelatorio(false)} />
                )}
                {confirmarContrato && (
                    <ConfirmacaoModal
                        titulo="Criar contrato a partir do briefing"
                        rotuloConfirmar="Criar imóveis e continuar"
                        rotuloProcessando="Criando imóveis..."
                        processando={salvando}
                        onConfirmar={criarContrato}
                        onCancelar={() => setConfirmarContrato(false)}
                    >
                        Cada endereço do briefing vira um imóvel de <strong>{nomeDoBriefing(briefing)}</strong>; um imóvel do cliente com o mesmo CEP,
                        número e complemento é reaproveitado. Depois, o Novo Contrato abre com os imóveis e os serviços do briefing para você conferir.
                    </ConfirmacaoModal>
                )}
            </>
        );
    };

    return (
        <MainLayout currentView="detalhe-briefing" onNavigate={onNavigate}>
            <div className="dashboard-content-wrapper cliente-page" style={{ maxWidth: '1000px' }}>
                <header className="dashboard-topbar">
                    <div>
                        <span className="welcome-date">Contratos • Briefing</span>
                        <h1 className="welcome-title">Briefing nº {briefingId}{briefing && ` — ${briefing.titulo}`}</h1>
                        {alterado && <p className="welcome-subtitle">Alterações sem gravar</p>}
                    </div>
                    <div className="cliente-header-acoes">
                        <button type="button" className="vital-btn vital-btn-ghost" onClick={() => onNavigate?.('briefings')}>← Briefings</button>
                    </div>
                </header>
                {feedback && <Alert type={feedback.type} onClose={() => setFeedback(null)}>{feedback.message}</Alert>}
                {renderConteudo()}
            </div>
        </MainLayout>
    );
};

export default DetalheBriefing;
