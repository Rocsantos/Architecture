import React, { useRef } from 'react';
import type { DocumentoPendente, TipoDocumento } from '../../../services/documentos.service';

interface AnexoDocumentoButtonProps {
    tipo: TipoDocumento;
    /** Ex.: "Cópia do CPF" — usado como descrição do documento no backend */
    descricao: string;
    rotulo: string;
    pendente?: DocumentoPendente;
    jaArquivado: boolean;
    onAnexar: (tipo: TipoDocumento, descricao: string, file: File) => void;
    onRemover: (tipo: TipoDocumento) => void;
}

export const AnexoDocumentoButton: React.FC<AnexoDocumentoButtonProps> = ({
    tipo, descricao, rotulo, pendente, jaArquivado, onAnexar, onRemover,
}) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) onAnexar(tipo, descricao, file);
        // Permite selecionar o mesmo arquivo novamente
        e.target.value = '';
    };

    return (
        <div className="anexo-documento">
            <input
                ref={inputRef}
                type="file"
                accept="image/*,.pdf"
                hidden
                onChange={handleArquivo}
            />
            <button
                type="button"
                className={`anexo-btn${pendente ? ' is-pendente' : ''}`}
                onClick={() => inputRef.current?.click()}
                title={pendente ? 'Substituir arquivo' : undefined}
            >
                {pendente ? `✔ ${pendente.file.name}` : `📎 ${jaArquivado ? 'Substituir' : 'Anexar'} ${rotulo}`}
            </button>
            {pendente && (
                <button type="button" className="anexo-remover" onClick={() => onRemover(tipo)} title="Remover anexo">
                    ✕
                </button>
            )}
            {jaArquivado && !pendente && <span className="anexo-arquivado">✓ já arquivado</span>}
        </div>
    );
};
