import React from 'react';
import { Modal } from '../../../components/ui/Modal';
import { DocumentoSelado, rotuloSelado } from '../../../services/contratos.service';
import { formatarDataBR } from '../../../utils/formatters';

interface TextoSeladoModalProps {
    selado: DocumentoSelado;
    onFechar: () => void;
}

/** Texto selado como foi gravado, com o hash para conferência */
export const TextoSeladoModal: React.FC<TextoSeladoModalProps> = ({ selado, onFechar }) => {
    const { item } = selado;
    return (
        <Modal
            titulo={`${rotuloSelado(selado)}${selado.tipo === 'aditivo' ? ` — ${selado.item.titulo}` : ''}`}
            larguraMaxima="900px"
            onFechar={onFechar}
            acoes={
                <button type="button" className="vital-btn vital-btn-secondary" onClick={onFechar}>
                    Fechar
                </button>
            }
        >
            <p className="cel-sub" style={{ margin: '0 0 0.75rem' }}>
                Selado em {formatarDataBR(item.criadoEm)} por {item.criadoPor.username}
            </p>
            <pre className="texto-selado">{item.texto}</pre>
            <p className="ficha-documento" style={{ marginTop: '0.75rem' }}>SHA-256: {item.hash}</p>
        </Modal>
    );
};
