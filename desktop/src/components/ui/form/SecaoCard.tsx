import React from 'react';

interface SecaoCardProps {
    titulo: string;
    descricao?: string;
    /** Elemento exibido à direita do título */
    acao?: React.ReactNode;
    children?: React.ReactNode;
}

/** Cartão de seção de formulário: título, descrição e conteúdo */
export const SecaoCard: React.FC<SecaoCardProps> = ({ titulo, descricao, acao, children }) => (
    <div className="dashboard-panel-card secao-card">
        <div className="secao-card-header">
            <div>
                <h3 className="secao-card-titulo">{titulo}</h3>
                {descricao && <p className="secao-card-descricao">{descricao}</p>}
            </div>
            {acao}
        </div>
        {children}
    </div>
);
