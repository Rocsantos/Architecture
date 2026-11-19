import React, { useEffect, useState } from 'react';
import { montarCaminho } from '../../../routes/paths';
import { projetoBuscarTodos, ProjetoResumo } from '../../../services/projetos.service';
import { LinhaDoTempoProjeto } from '../../projeto/components/LinhaDoTempoProjeto';

interface PainelFluxoProjetoProps {
    onNavigate?: (view: string) => void;
}

/** A tela Início lembra o último projeto escolhido neste computador */
const CHAVE_PROJETO = 'arch_inicio_projeto_fluxo';
/** O painel lista os projetos mais recentes; os demais ficam na tela de projetos */
const LIMITE_PROJETOS = 50;

const lerEscolhido = () => {
    try {
        return Number(localStorage.getItem(CHAVE_PROJETO)) || null;
    } catch {
        return null;
    }
};

const guardarEscolhido = (id: number) => {
    try {
        localStorage.setItem(CHAVE_PROJETO, String(id));
    } catch {
        // Sem armazenamento local, o painel volta ao projeto mais recente
    }
};

/** Fluxograma de um projeto na tela Início, só para consulta (ADR 013) */
export const PainelFluxoProjeto: React.FC<PainelFluxoProjetoProps> = ({ onNavigate }) => {
    const [projetos, setProjetos] = useState<ProjetoResumo[]>([]);
    const [projetoId, setProjetoId] = useState<number | null>(null);
    const [erro, setErro] = useState<string | null>(null);

    useEffect(() => {
        projetoBuscarTodos(1, LIMITE_PROJETOS)
            .then(({ projetos: lista }) => {
                setProjetos(lista);
                const escolhido = lerEscolhido();
                setProjetoId(lista.some(p => p.id === escolhido) ? escolhido : lista[0]?.id ?? null);
            })
            .catch(err => setErro(err instanceof Error ? err.message : String(err)));
    }, []);

    const escolher = (id: number) => {
        setProjetoId(id);
        guardarEscolhido(id);
    };

    return (
        <div className="dashboard-panel-card painel-fluxo">
            <div className="fluxo-barra">
                <h3 className="section-title" style={{ margin: 0 }}>🗺️ Fluxo do Projeto</h3>
                {projetos.length > 0 && (
                    <div className="fluxo-barra-acoes">
                        <select
                            className="vital-input sem-icone"
                            value={projetoId ?? ''}
                            onChange={e => escolher(Number(e.target.value))}
                            aria-label="Projeto"
                        >
                            {projetos.map(p => <option key={p.id} value={p.id}>nº {p.id} — {p.titulo}</option>)}
                        </select>
                        {projetoId && (
                            <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary"
                                onClick={() => onNavigate?.(montarCaminho('detalhe-projeto', { id: projetoId }))}>
                                Abrir projeto
                            </button>
                        )}
                    </div>
                )}
            </div>
            {erro ? (
                <p className="cel-sub">Não foi possível carregar os projetos: {erro}</p>
            ) : projetos.length === 0 ? (
                <p className="cel-sub">Nenhum projeto ainda. O projeto nasce na assinatura do contrato.</p>
            ) : projetoId ? (
                <LinhaDoTempoProjeto key={projetoId} projetoId={projetoId} podeEditar={false} podeCriarOs={false} detalhavel={false} altura={380} />
            ) : null}
        </div>
    );
};
