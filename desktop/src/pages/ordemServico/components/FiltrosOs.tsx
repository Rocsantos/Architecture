import React from 'react';
import type { ISituacao, ITag, IUsuarioResumo } from '../../../services/catalogos.service';
import { alternarId, FILTROS_VAZIOS, FiltrosVisao } from '../os.visao';
import { estiloCor } from './OsBadges';

interface FiltrosOsProps {
    valor: FiltrosVisao;
    onMudar: (valor: FiltrosVisao) => void;
    situacoes: ISituacao[];
    tags: ITag[];
    /** Com a lista, mostra o filtro de usuário e de papel */
    usuarios?: IUsuarioResumo[];
    /** Com a lista, mostra o filtro de projeto */
    projetos?: { id: number; titulo: string }[];
    /** Mostra o período (de / até) */
    periodo?: boolean;
    /** Campos fixos que "Limpar" não apaga (ex.: o usuário da linha do tempo) */
    manterAoLimpar?: Partial<FiltrosVisao>;
    /** Conteúdo extra na linha dos filtros (ex.: "Mostrar concluídas") */
    extra?: React.ReactNode;
}

/** Filtros por situação e tags, presentes em todas as visões, e os opcionais de projeto, usuário e período */
export const FiltrosOs: React.FC<FiltrosOsProps> = ({
    valor, onMudar, situacoes, tags, usuarios, projetos, periodo, manterAoLimpar, extra,
}) => {
    const mudar = (parcial: Partial<FiltrosVisao>) => onMudar({ ...valor, ...parcial });

    return (
        <div className="dashboard-panel-card filtros-visao">
            {(projetos || usuarios || periodo || extra) && (
                <div className="filtros-os">
                    {projetos && (
                        <select
                            className="vital-input sem-icone"
                            value={valor.projetoId ?? ''}
                            onChange={e => mudar({ projetoId: e.target.value ? Number(e.target.value) : null })}
                            aria-label="Filtrar por projeto"
                        >
                            <option value="">Todos os projetos</option>
                            {projetos.map(p => <option key={p.id} value={p.id}>Nº {p.id} — {p.titulo}</option>)}
                        </select>
                    )}
                    {usuarios && (
                        <>
                            <select
                                className="vital-input sem-icone"
                                value={valor.usuarioId}
                                onChange={e => mudar({ usuarioId: e.target.value })}
                                aria-label="Filtrar por usuário"
                            >
                                <option value="">Todos os usuários</option>
                                {usuarios.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                            </select>
                            <select
                                className="vital-input sem-icone filtros-visao-papel"
                                value={valor.papel}
                                onChange={e => mudar({ papel: e.target.value as FiltrosVisao['papel'] })}
                                disabled={!valor.usuarioId}
                                aria-label="Papel do usuário na OS"
                            >
                                <option value="">Responsável ou revisor</option>
                                <option value="responsavel">Só responsável</option>
                                <option value="revisor">Só revisor</option>
                            </select>
                        </>
                    )}
                    {periodo && (
                        <div className="filtros-visao-periodo">
                            <label>
                                De
                                <input type="date" className="vital-input sem-icone" value={valor.de}
                                    onChange={e => mudar({ de: e.target.value })} />
                            </label>
                            <label>
                                Até
                                <input type="date" className="vital-input sem-icone" value={valor.ate}
                                    onChange={e => mudar({ ate: e.target.value })} />
                            </label>
                        </div>
                    )}
                    {extra}
                </div>
            )}

            <div className="filtros-visao-chips" aria-label="Filtrar por situação">
                <span className="filtros-visao-rotulo">Situação</span>
                {situacoes.length === 0 && <span className="cel-sub">Nenhuma situação cadastrada</span>}
                {situacoes.map(s => (
                    <button
                        key={s.id}
                        type="button"
                        className={`chip-filtro${valor.situacaoIds.includes(s.id) ? ' is-ativo' : ''}`}
                        style={estiloCor('--chip-cor', s.cor)}
                        aria-pressed={valor.situacaoIds.includes(s.id)}
                        title={s.categoria.nome}
                        onClick={() => mudar({ situacaoIds: alternarId(valor.situacaoIds, s.id) })}
                    >
                        {s.nome}
                    </button>
                ))}
            </div>

            <div className="filtros-visao-chips" aria-label="Filtrar por tag">
                <span className="filtros-visao-rotulo">Tags</span>
                {tags.length === 0 && <span className="cel-sub">Nenhuma tag cadastrada</span>}
                {tags.map(t => (
                    <button
                        key={t.id}
                        type="button"
                        className={`chip-filtro${valor.tagIds.includes(t.id) ? ' is-ativo' : ''}`}
                        style={estiloCor('--chip-cor', t.cor)}
                        aria-pressed={valor.tagIds.includes(t.id)}
                        onClick={() => mudar({ tagIds: alternarId(valor.tagIds, t.id) })}
                    >
                        {t.nome}
                    </button>
                ))}
                <button
                    type="button"
                    className="vital-btn vital-btn-sm vital-btn-ghost filtros-visao-limpar"
                    onClick={() => onMudar({ ...FILTROS_VAZIOS, ...manterAoLimpar })}
                >
                    Limpar filtros
                </button>
            </div>
        </div>
    );
};
