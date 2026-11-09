import React, { useEffect, useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Modal } from '../../../components/ui/Modal';
import { contratoBuscarPrevia, contratoCadastrarVersao, IVersaoContrato } from '../../../services/contratos.service';
import type { CampoMesclagem } from '../../../services/modelosContrato.service';
import { EditorTextoContrato } from '../../modeloContrato/components/EditorTextoContrato';

interface NovaVersaoModalProps {
    contratoId: number;
    /** Versão mais nova, para corrigir a partir dela em vez do modelo */
    ultimaVersao: IVersaoContrato | null;
    campos: CampoMesclagem[];
    onFechar: () => void;
    onSelada: (versao: IVersaoContrato) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Revisa o texto (modelo mesclado ou última versão) e sela a versão nova. Selada, ela não muda mais (regra 8). */
export const NovaVersaoModal: React.FC<NovaVersaoModalProps> = ({ contratoId, ultimaVersao, campos, onFechar, onSelada }) => {
    const [origem, setOrigem] = useState<'modelo' | 'ultima'>(ultimaVersao ? 'ultima' : 'modelo');
    const [texto, setTexto] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    useEffect(() => {
        if (origem === 'ultima' && ultimaVersao) {
            setTexto(ultimaVersao.texto);
            setCarregando(false);
            return;
        }
        let ativo = true;
        setCarregando(true);
        contratoBuscarPrevia(contratoId)
            .then(previa => ativo && setTexto(previa))
            .catch(err => ativo && setErro(mensagemDe(err)))
            .finally(() => ativo && setCarregando(false));
        return () => { ativo = false; };
    }, [origem, contratoId, ultimaVersao]);

    const selar = async () => {
        if (!texto.trim()) {
            setErro('O texto da versão está vazio.');
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            onSelada(await contratoCadastrarVersao(contratoId, texto));
        } catch (err) {
            setErro(mensagemDe(err));
            setSalvando(false);
        }
    };

    const numero = (ultimaVersao?.numero ?? 0) + 1;

    return (
        <Modal
            titulo={`Nova versão (${numero}) do contrato nº ${contratoId}`}
            larguraMaxima="1100px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={selar} disabled={salvando || carregando}>
                        {salvando ? 'Selando...' : `🔒 Selar versão ${numero}`}
                    </button>
                </>
            }
        >
            <Alert type="warning">
                Depois de selada, a versão não muda. Para corrigir, gere outra versão antes da assinatura.
            </Alert>
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}

            {ultimaVersao && (
                <div className="contrato-origem" role="group" aria-label="Começar a partir de">
                    <span className="cel-sub">Começar a partir de:</span>
                    <button
                        type="button"
                        className={`vital-btn vital-btn-sm ${origem === 'ultima' ? 'vital-btn-primary' : 'vital-btn-ghost'}`}
                        onClick={() => setOrigem('ultima')}
                        disabled={salvando}
                    >
                        Versão {ultimaVersao.numero}
                    </button>
                    <button
                        type="button"
                        className={`vital-btn vital-btn-sm ${origem === 'modelo' ? 'vital-btn-primary' : 'vital-btn-ghost'}`}
                        onClick={() => setOrigem('modelo')}
                        disabled={salvando}
                    >
                        Modelo com os dados atuais
                    </button>
                </div>
            )}

            {carregando ? (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Montando o texto...</p>
                </div>
            ) : (
                <EditorTextoContrato valor={texto} onChange={setTexto} campos={campos} linhas={20} desabilitado={salvando} />
            )}
        </Modal>
    );
};
