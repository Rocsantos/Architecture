import React, { useEffect, useRef } from 'react';

interface ModalProps {
    titulo: string;
    larguraMaxima?: string;
    onFechar: () => void;
    /** Impede fechar via Esc/✕ (ex.: durante uma requisição) */
    bloqueado?: boolean;
    acoes?: React.ReactNode;
    children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ titulo, larguraMaxima = '640px', onFechar, bloqueado, acoes, children }) => {
    const overlay = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || bloqueado) return;
            // Com uma modal aberta sobre outra, o Esc fecha só a de cima (a última no documento)
            const abertas = document.querySelectorAll('.modal-overlay');
            if (abertas[abertas.length - 1] === overlay.current) onFechar();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onFechar, bloqueado]);

    return (
        <div ref={overlay} className="modal-overlay" role="dialog" aria-modal="true" aria-label={titulo}>
            <div className="dashboard-panel-card modal-card" style={{ maxWidth: larguraMaxima }}>
                <div className="modal-header">
                    <h3>{titulo}</h3>
                    <button type="button" className="modal-fechar" onClick={onFechar} disabled={bloqueado} aria-label="Fechar">
                        ✕
                    </button>
                </div>
                {children}
                {acoes && <div className="modal-acoes">{acoes}</div>}
            </div>
        </div>
    );
};
