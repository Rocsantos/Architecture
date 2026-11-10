import React, { useEffect, useState } from 'react';
import { ITag, tagsListar } from '../../../services/catalogos.service';
import { osAlterarTags, OrdemServicoResponse } from '../../../services/ordensServico.service';
import { alternarId } from '../os.visao';
import { estiloCor, TagsOs } from './OsBadges';

interface TagsOsPainelProps {
    os: OrdemServicoResponse;
    /** Responsável, revisor ou quem tem Editar em OS */
    podeAlterar: boolean;
    onAlterada: () => void;
    onErro: (mensagem: string) => void;
}

/** Tags da OS na ficha. Quem participa da OS marca e desmarca (ADR 009) */
export const TagsOsPainel: React.FC<TagsOsPainelProps> = ({ os, podeAlterar, onAlterada, onErro }) => {
    const [editando, setEditando] = useState(false);
    const [catalogo, setCatalogo] = useState<ITag[]>([]);
    const [selecionadas, setSelecionadas] = useState<number[]>([]);
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (editando) tagsListar().then(setCatalogo).catch(err => onErro(err instanceof Error ? err.message : String(err)));
    }, [editando, onErro]);

    const abrirEdicao = () => {
        setSelecionadas(os.tags.map(vinculo => vinculo.tagId));
        setEditando(true);
    };

    const salvar = async () => {
        setSalvando(true);
        try {
            await osAlterarTags(os.id, selecionadas);
            setEditando(false);
            onAlterada();
        } catch (err) {
            onErro(err instanceof Error ? err.message : String(err));
        } finally {
            setSalvando(false);
        }
    };

    if (!editando) {
        return (
            <div className="tags-os">
                {os.tags.length ? <TagsOs tags={os.tags} /> : <span className="cel-sub">Nenhuma tag.</span>}
                {podeAlterar && (
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={abrirEdicao}>
                        🏷️ Editar tags
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="tags-os-edicao">
            <div className="filtros-visao-chips">
                {catalogo.length === 0 && <span className="cel-sub">Nenhuma tag cadastrada.</span>}
                {catalogo.map(tag => (
                    <button
                        key={tag.id}
                        type="button"
                        className={`chip-filtro${selecionadas.includes(tag.id) ? ' is-ativo' : ''}`}
                        style={estiloCor('--chip-cor', tag.cor)}
                        aria-pressed={selecionadas.includes(tag.id)}
                        onClick={() => setSelecionadas(atual => alternarId(atual, tag.id))}
                        disabled={salvando}
                    >
                        {tag.nome}
                    </button>
                ))}
            </div>
            <div className="cel-acoes">
                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => setEditando(false)} disabled={salvando}>
                    Cancelar
                </button>
                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={salvar} disabled={salvando}>
                    {salvando ? 'Salvando...' : 'Salvar tags'}
                </button>
            </div>
        </div>
    );
};
