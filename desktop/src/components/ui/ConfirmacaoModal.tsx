import React from 'react';
import { Modal } from './Modal';

interface ConfirmacaoModalProps {
    titulo: string;
    children: React.ReactNode;
    /** Rótulo do botão de confirmação (ex.: "Sim, Desativar") */
    rotuloConfirmar: string;
    /** Rótulo exibido enquanto a ação está em andamento */
    rotuloProcessando?: string;
    processando: boolean;
    perigoso?: boolean;
    onConfirmar: () => void;
    onCancelar: () => void;
}

/** Diálogo de confirmação com bloqueio durante a requisição */
export const ConfirmacaoModal: React.FC<ConfirmacaoModalProps> = ({
    titulo, children, rotuloConfirmar, rotuloProcessando = 'Processando...', processando, perigoso = true,
    onConfirmar, onCancelar,
}) => (
    <Modal
        titulo={titulo}
        larguraMaxima="480px"
        onFechar={onCancelar}
        bloqueado={processando}
        acoes={
            <>
                <button type="button" className="vital-btn vital-btn-ghost" onClick={onCancelar} disabled={processando}>
                    Cancelar
                </button>
                <button
                    type="button"
                    className={`vital-btn ${perigoso ? 'vital-btn-danger' : 'vital-btn-primary'}`}
                    style={{ minWidth: '120px' }}
                    onClick={onConfirmar}
                    disabled={processando}
                >
                    {processando ? rotuloProcessando : rotuloConfirmar}
                </button>
            </>
        }
    >
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', lineHeight: 1.5 }}>{children}</div>
    </Modal>
);
