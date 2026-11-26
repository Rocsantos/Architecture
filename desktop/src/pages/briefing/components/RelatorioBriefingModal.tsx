import React, { useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Modal } from '../../../components/ui/Modal';
import { abrirArquivo } from '../../../services/arquivos.service';
import { briefingBuscarRelatorio, briefingGerarPdf, BriefingResumo, RelatorioBriefing } from '../../../services/briefings.service';
import { formatarDataBR } from '../../../utils/formatters';

interface RelatorioBriefingModalProps {
    briefing: BriefingResumo;
    /** Sem ele, o PDF não é gerado (só a consulta na tela) */
    podeGerarPdf: boolean;
    onPdfGerado: () => void;
    onFechar: () => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Relatório geral do briefing (ADR 016): as respostas na ordem do formulário e o PDF na pasta do cliente */
export const RelatorioBriefingModal: React.FC<RelatorioBriefingModalProps> = ({ briefing, podeGerarPdf, onPdfGerado, onFechar }) => {
    const [relatorio, setRelatorio] = useState<RelatorioBriefing | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [gerando, setGerando] = useState(false);
    const [caminho, setCaminho] = useState<string | null>(null);

    useEffect(() => {
        briefingBuscarRelatorio(briefing.id).then(setRelatorio).catch(err => setErro(mensagemDe(err)));
    }, [briefing.id]);

    const gerar = async () => {
        if (!relatorio) return;
        setGerando(true);
        setErro(null);
        try {
            setCaminho(await briefingGerarPdf(briefing, relatorio));
            onPdfGerado();
        } catch (err) {
            setErro(mensagemDe(err));
        } finally {
            setGerando(false);
        }
    };

    return (
        <Modal
            titulo={`Relatório do briefing nº ${briefing.id}`}
            larguraMaxima="820px"
            onFechar={onFechar}
            bloqueado={gerando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={gerando}>Fechar</button>
                    {podeGerarPdf && briefing.cliente && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={gerar} disabled={gerando || !relatorio}>
                            {gerando ? 'Gerando...' : '📄 Gravar PDF na pasta do cliente'}
                        </button>
                    )}
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            {!briefing.cliente && (
                <Alert type="info">Briefing de lead: o PDF é gravado na pasta do cliente depois que o lead for convertido.</Alert>
            )}
            {caminho && (
                <Alert type="success" title="PDF gravado">
                    {caminho}{' '}
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => abrirArquivo(caminho).catch(err => setErro(mensagemDe(err)))}>
                        Abrir
                    </button>
                </Alert>
            )}
            {!relatorio && !erro && (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Montando o relatório...</p>
                </div>
            )}
            {relatorio && (
                <div className="relatorio-briefing">
                    <h3>{relatorio.titulo}</h3>
                    <p className="cel-sub">{relatorio.nome} · {formatarDataBR(relatorio.data)} · {relatorio.modelo}</p>
                    {relatorio.pendencias.length > 0 && (
                        <Alert type="warning" title="Obrigatórios sem resposta">{relatorio.pendencias.join(' · ')}</Alert>
                    )}
                    {relatorio.blocos.map((bloco, i) => (
                        <div key={i} className="relatorio-bloco">
                            {bloco.titulo && <h4>{bloco.titulo}</h4>}
                            <dl>
                                {bloco.itens.map((item, j) => (item.titulo ? (
                                    <h5 key={j}>{item.rotulo}</h5>
                                ) : (
                                    <div key={j} className="relatorio-item">
                                        <dt>{item.rotulo}</dt>
                                        <dd>{item.valor || '—'}</dd>
                                    </div>
                                )))}
                            </dl>
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
};
