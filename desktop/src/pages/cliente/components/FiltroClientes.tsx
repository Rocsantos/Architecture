import React from 'react';

export type FiltroTipo = 'todos' | 'pf' | 'pj';

interface FiltroClientesProps {
    busca: string;
    onBuscaChange: (valor: string) => void;
    filtroTipo: FiltroTipo;
    onFiltroTipoChange: (tipo: FiltroTipo) => void;
    contagens: Record<FiltroTipo, number>;
    /** Texto de apoio exibido abaixo da busca (ex.: escopo do filtro) */
    dica?: string;
}

const OPCOES: { tipo: FiltroTipo; rotulo: string }[] = [
    { tipo: 'todos', rotulo: 'Todos' },
    { tipo: 'pf', rotulo: 'Pessoa Física' },
    { tipo: 'pj', rotulo: 'Pessoa Jurídica' },
];

export const FiltroClientes: React.FC<FiltroClientesProps> = ({
    busca, onBuscaChange, filtroTipo, onFiltroTipoChange, contagens, dica,
}) => (
    <div className="dashboard-panel-card cliente-filtros">
        <div className="cliente-busca">
            <input
                type="text"
                placeholder="Buscar por titular, razão social, CPF, CNPJ, RG ou e-mail..."
                value={busca}
                onChange={e => onBuscaChange(e.target.value)}
                className="vital-input"
            />
            <span className="cliente-busca-icone">🔍</span>
            {busca && (
                <button type="button" className="cliente-busca-limpar" onClick={() => onBuscaChange('')} aria-label="Limpar busca">
                    ✕
                </button>
            )}
        </div>

        <div className="segmented">
            {OPCOES.map(({ tipo, rotulo }) => (
                <button
                    key={tipo}
                    type="button"
                    className={`vital-btn${filtroTipo === tipo ? ' is-ativo' : ''}`}
                    onClick={() => onFiltroTipoChange(tipo)}
                >
                    {rotulo} ({contagens[tipo]})
                </button>
            ))}
        </div>

        {dica && <p className="cliente-busca-dica">{dica}</p>}
    </div>
);
