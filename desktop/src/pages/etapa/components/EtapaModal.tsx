import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { CampoTextarea, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { etapaAtualizar, etapaCadastrar, EtapaResponse } from '../../../services/etapas.service';

interface EtapaModalProps {
    tipoServicoId: number;
    tipoServicoTitulo: string;
    /** Nula cadastra uma etapa nova, no fim do checklist */
    etapa: EtapaResponse | null;
    onFechar: () => void;
    onSalva: () => void;
}

const LIMITE_TITULO = 100;
const LIMITE_DESCRICAO = 255;

export const EtapaModal: React.FC<EtapaModalProps> = ({ tipoServicoId, tipoServicoTitulo, etapa, onFechar, onSalva }) => {
    const [titulo, setTitulo] = useState(etapa?.titulo ?? '');
    const [descricao, setDescricao] = useState(etapa?.descricao ?? '');
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);

    const salvar = async (evento: React.FormEvent) => {
        evento.preventDefault();
        if (!titulo.trim()) {
            setErro('Informe o título da etapa.');
            return;
        }
        setSalvando(true);
        setErro(null);
        try {
            const dados = { tipoServicoId, titulo: titulo.trim(), descricao: descricao.trim() || null };
            await (etapa ? etapaAtualizar(etapa.id, dados) : etapaCadastrar(dados));
            onSalva();
        } catch (err) {
            setErro(err instanceof Error ? err.message : String(err));
            setSalvando(false);
        }
    };

    return (
        <Modal
            titulo={etapa ? 'Editar etapa' : `Nova etapa — ${tipoServicoTitulo}`}
            larguraMaxima="560px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={
                <>
                    <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" form="form-etapa" className="vital-btn vital-btn-primary" disabled={salvando}>
                        {salvando ? 'Salvando...' : 'Salvar etapa'}
                    </button>
                </>
            }
        >
            {erro && <Alert type="error" onClose={() => setErro(null)}>{erro}</Alert>}
            <form id="form-etapa" onSubmit={salvar} className="form-grid">
                <CampoTexto
                    label="Título *"
                    largo
                    value={titulo}
                    maxLength={LIMITE_TITULO}
                    placeholder="Ex: Estudo preliminar"
                    onChange={e => setTitulo(e.target.value)}
                    autoFocus
                />
                <CampoTextarea
                    label="Descrição"
                    largo
                    value={descricao}
                    maxLength={LIMITE_DESCRICAO}
                    onChange={e => setDescricao(e.target.value)}
                />
            </form>
            {!etapa && <p className="cel-sub">A etapa entra no fim do checklist. Ela aparece nas OS novas e nas existentes na próxima edição.</p>}
        </Modal>
    );
};
