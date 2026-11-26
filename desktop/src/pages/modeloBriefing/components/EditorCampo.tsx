import React from 'react';
import type { CodigoTipoCampo } from '../../../services/modelosBriefing.service';
import { TIPOS_COM_OPCOES, TIPOS_DO_CADASTRO } from '../../../services/modelosBriefing.service';
import {
    CampoEditavel,
    campoNovo,
    chaveLivre,
    iconeDoTipo,
    LIMITE_AJUDA,
    LIMITE_CHAVE,
    LIMITE_ROTULO,
    TIPOS_NA_PALETA,
} from '../modeloBriefing.form';

const GRUPOS_DA_PALETA = [
    { grupo: 'basico', titulo: 'Perguntas' },
    { grupo: 'cadastro', titulo: 'Imóvel e serviços (viram cadastro no contrato)' },
    { grupo: 'organizacao', titulo: 'Organização' },
] as const;

interface PaletaCamposProps {
    nomes: Map<CodigoTipoCampo, string>;
    /** Dentro do grupo não há outro grupo */
    dentroDoGrupo?: boolean;
    onEscolher: (tipo: CodigoTipoCampo) => void;
}

/** Botões para adicionar cada tipo de campo, agrupados */
export const PaletaCampos: React.FC<PaletaCamposProps> = ({ nomes, dentroDoGrupo, onEscolher }) => (
    <div className="paleta-campos">
        {GRUPOS_DA_PALETA.map(({ grupo, titulo }) => (
            <div key={grupo} className="paleta-campos-grupo">
                <span className="cel-sub">{titulo}</span>
                <div className="paleta-campos-botoes">
                    {TIPOS_NA_PALETA.filter(t => t.grupo === grupo && !(dentroDoGrupo && t.tipo === 'GRUPO')).map(t => (
                        <button key={t.tipo} type="button" className="vital-btn vital-btn-sm vital-btn-ghost paleta-campo" onClick={() => onEscolher(t.tipo)}>
                            <span aria-hidden="true">{t.icone}</span> {nomes.get(t.tipo) ?? t.tipo}
                        </button>
                    ))}
                </div>
            </div>
        ))}
    </div>
);

interface EditorCampoProps {
    campo: CampoEditavel;
    indice: number;
    total: number;
    /** Chaves de todo o formulário, para a chave automática não repetir */
    usadas: string[];
    nomes: Map<CodigoTipoCampo, string>;
    dentroDoGrupo?: boolean;
    onMudar: (campo: CampoEditavel) => void;
    onMover: (passo: -1 | 1) => void;
    onRemover: () => void;
}

/** Card de um campo do modelo: rótulo, chave, ajuda, opções e, no grupo, os campos de dentro */
export const EditorCampo: React.FC<EditorCampoProps> = ({ campo, indice, total, usadas, nomes, dentroDoGrupo, onMudar, onMover, onRemover }) => {
    const mudar = (parcial: Partial<CampoEditavel>) => onMudar({ ...campo, ...parcial });
    const outras = usadas.filter(c => c !== campo.chave);

    const mudarRotulo = (rotulo: string) =>
        mudar({ rotulo, ...(!campo.chaveManual && { chave: chaveLivre(rotulo, outras) }) });

    const mudarFilho = (i: number, filho: CampoEditavel) => mudar({ campos: campo.campos.map((f, j) => (j === i ? filho : f)) });
    const moverFilho = (i: number, passo: -1 | 1) => {
        const campos = [...campo.campos];
        const destino = i + passo;
        if (destino < 0 || destino >= campos.length) return;
        [campos[i], campos[destino]] = [campos[destino], campos[i]];
        mudar({ campos });
    };

    const doCadastro = TIPOS_DO_CADASTRO.includes(campo.tipo);
    return (
        <div className={`campo-modelo campo-modelo-${campo.tipo.toLowerCase()}${dentroDoGrupo ? ' is-filho' : ''}`}>
            <div className="campo-modelo-linha">
                <span className="campo-modelo-icone" title={nomes.get(campo.tipo)}>{iconeDoTipo(campo.tipo)}</span>
                <input
                    className="vital-input sem-icone campo-modelo-rotulo"
                    value={campo.rotulo}
                    maxLength={LIMITE_ROTULO}
                    placeholder={campo.tipo === 'TITULO' ? 'Título da seção' : campo.tipo === 'GRUPO' ? 'Nome de cada item (ex.: Casa)' : 'Pergunta'}
                    onChange={e => mudarRotulo(e.target.value)}
                    aria-label="Rótulo do campo"
                />
                <span className={`badge-tipo${doCadastro ? ' campo-modelo-cadastro' : ''}`} title={doCadastro ? 'Vira imóvel ou tipo de serviço no contrato' : undefined}>
                    {nomes.get(campo.tipo) ?? campo.tipo}
                </span>
                <div className="cel-acoes">
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onMover(-1)} disabled={indice === 0} aria-label="Subir o campo">↑</button>
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onMover(1)} disabled={indice === total - 1} aria-label="Descer o campo">↓</button>
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={onRemover} aria-label="Remover o campo">🗑</button>
                </div>
            </div>

            <div className="campo-modelo-detalhes">
                <label className="campo-modelo-chave" title="Use no modelo de contrato como {{briefing.chave}}">
                    <span className="cel-sub">{'{{briefing.'}</span>
                    <input
                        className="vital-input sem-icone"
                        value={campo.chave}
                        maxLength={LIMITE_CHAVE}
                        onChange={e => mudar({ chave: e.target.value.replace(/\s/g, ''), chaveManual: true })}
                        aria-label="Chave do campo"
                    />
                    <span className="cel-sub">{'}}'}</span>
                </label>
                {campo.tipo !== 'TITULO' && (
                    <label className="checkbox-label">
                        <input type="checkbox" checked={campo.obrigatorio} onChange={e => mudar({ obrigatorio: e.target.checked })} />
                        {campo.tipo === 'GRUPO' ? 'Ao menos um item' : 'Obrigatório'}
                    </label>
                )}
                {campo.tipo === 'CHECKLIST' && (
                    <label className="checkbox-label">
                        <input type="checkbox" checked={campo.comQuantidade} onChange={e => mudar({ comQuantidade: e.target.checked })} />
                        Pedir quantidade
                    </label>
                )}
                {campo.tipo !== 'TITULO' && (
                    <input
                        className="vital-input sem-icone campo-modelo-ajuda"
                        value={campo.ajuda}
                        maxLength={LIMITE_AJUDA}
                        placeholder="Texto de ajuda (opcional)"
                        onChange={e => mudar({ ajuda: e.target.value })}
                        aria-label="Texto de ajuda"
                    />
                )}
            </div>

            {TIPOS_COM_OPCOES.includes(campo.tipo) && (
                <div className="campo-modelo-opcoes">
                    <label className="form-label">Opções, uma por linha</label>
                    <textarea
                        className="vital-input sem-icone campo-textarea"
                        rows={Math.min(8, Math.max(3, campo.opcoesTexto.split('\n').length))}
                        value={campo.opcoesTexto}
                        onChange={e => mudar({ opcoesTexto: e.target.value })}
                    />
                </div>
            )}

            {campo.tipo === 'GRUPO' && (
                <div className="campo-modelo-filhos">
                    <span className="cel-sub">Campos de cada {campo.rotulo.toLowerCase() || 'item'}: no briefing, o botão "Adicionar" repete estes campos.</span>
                    {campo.campos.map((filho, i) => (
                        <EditorCampo
                            key={filho.uid}
                            campo={filho}
                            indice={i}
                            total={campo.campos.length}
                            usadas={usadas}
                            nomes={nomes}
                            dentroDoGrupo
                            onMudar={novo => mudarFilho(i, novo)}
                            onMover={passo => moverFilho(i, passo)}
                            onRemover={() => mudar({ campos: campo.campos.filter((_, j) => j !== i) })}
                        />
                    ))}
                    <PaletaCampos nomes={nomes} dentroDoGrupo onEscolher={tipo => mudar({ campos: [...campo.campos, campoNovo(tipo, usadas)] })} />
                </div>
            )}
        </div>
    );
};
