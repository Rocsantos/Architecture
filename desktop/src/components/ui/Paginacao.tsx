import React from 'react';

interface PaginacaoProps {
    pagina: number;
    totalPaginas: number;
    totalRegistros: number;
    /** Ex.: "clientes cadastrados", "ordens de serviço" */
    rotuloRegistros?: string;
    onMudarPagina: (pagina: number) => void;
}

export const Paginacao: React.FC<PaginacaoProps> = ({
    pagina, totalPaginas, totalRegistros, rotuloRegistros = 'registros', onMudarPagina,
}) => (
    <div className="paginacao">
        <span className="paginacao-info">
            Página {pagina} de {totalPaginas} ({totalRegistros} {rotuloRegistros})
        </span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
                type="button"
                className="vital-btn vital-btn-secondary"
                onClick={() => onMudarPagina(pagina - 1)}
                disabled={pagina <= 1}
            >
                ← Anterior
            </button>
            <button
                type="button"
                className="vital-btn vital-btn-secondary"
                onClick={() => onMudarPagina(pagina + 1)}
                disabled={pagina >= totalPaginas}
            >
                Próxima →
            </button>
        </div>
    </div>
);
