import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { ContratoResumo, contratoEnviarAssinado, DocumentoSelado, rotuloSelado } from '../../../services/contratos.service';
import { hojeInputDate } from '../../../utils/formatters';

interface EnviarAssinadoModalProps {
    contrato: ContratoResumo;
    selado: DocumentoSelado;
    onFechar: () => void;
    onEnviado: () => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Recebe o PDF assinado, grava na pasta do cliente e registra a assinatura (regra 9). */
export const EnviarAssinadoModal: React.FC<EnviarAssinadoModalProps> = ({ contrato, selado, onFechar, onEnviado }) => {
    const [arquivo, setArquivo] = useState<File | null>(null);
    const [data, setData] = useState(hojeInputDate());
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const enviar = async () => {
        if (!arquivo) {
            setErro('Escolha o PDF assinado.');
            return;
        }
        if (!/\.pdf$/i.test(arquivo.name)) {
            setErro('O arquivo assinado precisa ser um PDF.');
            return;
        }
        if (!data) {
            setErro('Informe a data da assinatura.');
            return;
        }
        setEnviando(true);
        setErro(null);
        try {
            await contratoEnviarAssinado(contrato, selado, arquivo, data);
            onEnviado();
        } catch (err) {
            setErro(mensagemDe(err));
            setEnviando(false);
        }
    };

    return (
        <Modal
            titulo={`PDF assinado — ${rotuloSelado(selado)}`}
            larguraMaxima="560px"
            onFechar={onFechar}
            bloqueado={enviando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={enviando}>
                        Cancelar
                    </button>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={enviar} disabled={enviando}>
                        {enviando ? 'Enviando...' : 'Registrar assinatura'}
                    </button>
                </>
            }
        >
            {selado.tipo === 'versao' && (
                <Alert type="warning">
                    O contrato passa a <strong>Assinado</strong>. Depois disso, mudanças só entram por aditivo.
                </Alert>
            )}
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <div className="form-grid">
                <div className="form-group form-span-2">
                    <label className="form-label">PDF assinado *</label>
                    <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="vital-input sem-icone"
                        onChange={e => setArquivo(e.target.files?.[0] ?? null)}
                        disabled={enviando}
                    />
                </div>
                <CampoTexto
                    label="Data da assinatura *"
                    type="date"
                    value={data}
                    max={hojeInputDate()}
                    onChange={e => setData(e.target.value)}
                    disabled={enviando}
                />
            </div>
            <p className="cel-sub" style={{ marginTop: '0.75rem' }}>
                O arquivo é gravado na pasta do cliente, ao lado do PDF gerado.
            </p>
        </Modal>
    );
};
