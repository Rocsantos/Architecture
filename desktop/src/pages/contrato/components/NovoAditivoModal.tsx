import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { contratoCadastrarAditivo, IAditivoContrato } from '../../../services/contratos.service';
import type { CampoMesclagem } from '../../../services/modelosContrato.service';
import { EditorTextoContrato } from '../../modeloContrato/components/EditorTextoContrato';
import { LIMITE_TITULO } from '../contrato.form';

interface NovoAditivoModalProps {
    contratoId: number;
    proximoNumero: number;
    campos: CampoMesclagem[];
    onFechar: () => void;
    onSelado: (aditivo: IAditivoContrato) => void;
}

const mensagemDe = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Aditivo de um contrato assinado. É selado ao salvar, como a versão. */
export const NovoAditivoModal: React.FC<NovoAditivoModalProps> = ({ contratoId, proximoNumero, campos, onFechar, onSelado }) => {
    const [titulo, setTitulo] = useState('');
    const [texto, setTexto] = useState(
        `ADITIVO Nº ${proximoNumero} AO CONTRATO Nº {{contrato.numero}}\n\n` +
        'CONTRATANTE: {{cliente.nome}}, {{cliente.documento}}.\n' +
        'IMÓVEL: {{imovel.endereco}}.\n\n',
    );
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const selar = async () => {
        if (!titulo.trim() || !texto.trim()) {
            setErro('Informe o título e o texto do aditivo.');
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            onSelado(await contratoCadastrarAditivo(contratoId, { titulo: titulo.trim(), texto }));
        } catch (err) {
            setErro(mensagemDe(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={`Aditivo ${proximoNumero} ao contrato nº ${contratoId}`}
            larguraMaxima="1100px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>
                        Cancelar
                    </button>
                    <button type="button" className="vital-btn vital-btn-primary" onClick={selar} disabled={salvando}>
                        {salvando ? 'Selando...' : `🔒 Selar aditivo ${proximoNumero}`}
                    </button>
                </>
            }
        >
            <Alert type="warning">Depois de selado, o aditivo não muda.</Alert>
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <div className="form-grid">
                <CampoTexto
                    label="Título *"
                    largo
                    value={titulo}
                    maxLength={LIMITE_TITULO}
                    placeholder="Ex: Inclusão do projeto de interiores"
                    onChange={e => setTitulo(e.target.value)}
                    disabled={salvando}
                />
            </div>
            <EditorTextoContrato valor={texto} onChange={setTexto} campos={campos} linhas={18} desabilitado={salvando} />
        </Modal>
    );
};
