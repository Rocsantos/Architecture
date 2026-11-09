import React, { useRef } from 'react';
import type { CampoMesclagem } from '../../../services/modelosContrato.service';
import { camposDesconhecidos, LIMITE_TEXTO } from '../modeloContrato.form';

interface EditorTextoContratoProps {
    valor: string;
    onChange: (valor: string) => void;
    /** Campos de mesclagem. Lista vazia esconde o painel lateral. */
    campos: CampoMesclagem[];
    linhas?: number;
    desabilitado?: boolean;
    placeholder?: string;
}

/**
 * Texto do contrato com o painel de campos de mesclagem.
 * Clicar num campo insere `{{chave}}` na posição do cursor.
 */
export const EditorTextoContrato: React.FC<EditorTextoContratoProps> = ({
    valor, onChange, campos, linhas = 22, desabilitado, placeholder,
}) => {
    const areaRef = useRef<HTMLTextAreaElement>(null);
    const desconhecidos = campos.length ? camposDesconhecidos(valor, campos) : [];

    const inserir = (chave: string) => {
        const area = areaRef.current;
        const marcador = `{{${chave}}}`;
        const inicio = area?.selectionStart ?? valor.length;
        const fim = area?.selectionEnd ?? valor.length;
        onChange(valor.slice(0, inicio) + marcador + valor.slice(fim));
        // Devolve o foco com o cursor logo depois do campo inserido
        requestAnimationFrame(() => {
            area?.focus();
            area?.setSelectionRange(inicio + marcador.length, inicio + marcador.length);
        });
    };

    return (
        <div className={campos.length ? 'editor-contrato' : undefined}>
            <div className="form-group">
                <textarea
                    ref={areaRef}
                    className="vital-input sem-icone campo-textarea editor-contrato-texto"
                    rows={linhas}
                    maxLength={LIMITE_TEXTO}
                    value={valor}
                    onChange={e => onChange(e.target.value)}
                    disabled={desabilitado}
                    placeholder={placeholder}
                    spellCheck
                />
                {desconhecidos.length > 0 && (
                    <p className="editor-contrato-aviso">
                        Campos desconhecidos: {desconhecidos.map(c => `{{${c}}}`).join(', ')}. O sistema não vai aceitar o texto assim.
                    </p>
                )}
            </div>

            {campos.length > 0 && (
                <aside className="editor-contrato-campos" aria-label="Campos de mesclagem">
                    <h4>Campos</h4>
                    <p className="cel-sub">Clique para inserir no cursor. O valor entra ao gerar a versão.</p>
                    <ul>
                        {campos.map(campo => (
                            <li key={campo.chave}>
                                <button
                                    type="button"
                                    onClick={() => inserir(campo.chave)}
                                    disabled={desabilitado}
                                    title={`${campo.descricao}. Ex.: ${campo.exemplo}`}
                                >
                                    <code>{`{{${campo.chave}}}`}</code>
                                    <span>{campo.descricao}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </aside>
            )}
        </div>
    );
};
