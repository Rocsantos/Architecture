import React from 'react';

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;
type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

interface CampoBaseProps {
    label: string;
    /** Ocupa duas colunas do .form-grid */
    largo?: boolean;
    /** Conteúdo exibido abaixo do campo (ex.: botão de anexo) */
    extra?: React.ReactNode;
}

export const CampoTexto: React.FC<CampoBaseProps & InputProps> = ({ label, largo, extra, type = 'text', ...input }) => (
    <div className={`form-group${largo ? ' form-span-2' : ''}`}>
        <label className="form-label">{label}</label>
        <input type={type} className="vital-input sem-icone" {...input} />
        {extra}
    </div>
);

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const CampoTextarea: React.FC<CampoBaseProps & TextareaProps> = ({ label, largo, extra, rows = 3, ...textarea }) => (
    <div className={`form-group${largo ? ' form-span-2' : ''}`}>
        <label className="form-label">{label}</label>
        <textarea rows={rows} className="vital-input sem-icone campo-textarea" {...textarea} />
        {extra}
    </div>
);

interface CampoSelectProps extends CampoBaseProps, SelectProps {
    opcoes: { value: string | number; label: string }[];
}

export const CampoSelect: React.FC<CampoSelectProps> = ({ label, largo, extra, opcoes, ...select }) => (
    <div className={`form-group${largo ? ' form-span-2' : ''}`}>
        <label className="form-label">{label}</label>
        <select className="vital-input sem-icone" {...select}>
            {opcoes.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
            ))}
        </select>
        {extra}
    </div>
);
