import React from 'react';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { hojeInputDate } from '../../../utils/formatters';
import type { CatalogosProjeto } from '../hooks/useProjetoForm';
import { LIMITE_TITULO, OrdemForm } from '../projeto.form';

interface OrdensSugeridasProps {
    ordens: OrdemForm[];
    catalogos: CatalogosProjeto;
    usuarioLogadoId?: string;
    onAlterar: (chave: string, alteracao: Partial<Omit<OrdemForm, 'chave'>>) => void;
    onRemover: (chave: string) => void;
}

/** Uma linha editável por OS sugerida. Só as marcadas são criadas. */
export const OrdensSugeridas: React.FC<OrdensSugeridasProps> = ({ ordens, catalogos, usuarioLogadoId, onAlterar, onRemover }) => {
    const opcoesUsuario = [
        { value: '', label: 'Selecione...' },
        ...catalogos.usuarios.map(u => ({ value: u.id, label: `${u.username}${u.id === usuarioLogadoId ? ' (você)' : ''}` })),
    ];

    if (ordens.length === 0) {
        return <p className="cel-sub">Nenhuma OS sugerida. Adicione as OS à mão ou crie o projeto vazio.</p>;
    }

    return (
        <div className="os-sugeridas">
            {ordens.map((ordem, indice) => (
                <div key={ordem.chave} className={`os-sugerida${ordem.incluir ? '' : ' is-ignorada'}`}>
                    <div className="os-sugerida-cabecalho">
                        <label className="checkbox-label">
                            <input type="checkbox" checked={ordem.incluir} onChange={e => onAlterar(ordem.chave, { incluir: e.target.checked })} />
                            <strong>OS {indice + 1}</strong>
                            {ordem.origem && <span className="cel-sub">· sugerida por {ordem.origem}</span>}
                        </label>
                        <button
                            type="button"
                            className="vital-btn vital-btn-sm vital-btn-danger-soft"
                            onClick={() => onRemover(ordem.chave)}
                            title="Remover da lista"
                        >
                            🗑️
                        </button>
                    </div>
                    {ordem.incluir && (
                        <div className="form-grid">
                            <CampoTexto
                                label="Título *"
                                value={ordem.titulo}
                                maxLength={LIMITE_TITULO}
                                onChange={e => onAlterar(ordem.chave, { titulo: e.target.value })}
                            />
                            <CampoSelect
                                label="Tipo de serviço *"
                                value={ordem.tipoServicoId ?? ''}
                                onChange={e => onAlterar(ordem.chave, { tipoServicoId: e.target.value ? Number(e.target.value) : null })}
                                opcoes={[
                                    { value: '', label: 'Selecione...' },
                                    ...catalogos.tiposServico.map(t => ({ value: t.id, label: t.titulo })),
                                ]}
                            />
                            <CampoSelect
                                label="Responsável *"
                                value={ordem.responsavelId}
                                onChange={e => onAlterar(ordem.chave, { responsavelId: e.target.value })}
                                opcoes={opcoesUsuario}
                            />
                            <CampoSelect
                                label="Revisor *"
                                value={ordem.revisorId}
                                onChange={e => onAlterar(ordem.chave, { revisorId: e.target.value })}
                                opcoes={opcoesUsuario}
                            />
                            <CampoSelect
                                label="Situação inicial"
                                value={ordem.situacaoId ?? ''}
                                onChange={e => onAlterar(ordem.chave, { situacaoId: e.target.value ? Number(e.target.value) : null })}
                                opcoes={[
                                    { value: '', label: 'Sem situação definida' },
                                    ...catalogos.situacoes.map(s => ({ value: s.id, label: `${s.nome} (${s.categoria.nome})` })),
                                ]}
                            />
                            <div className="form-grid os-sugerida-datas">
                                <CampoTexto
                                    label="Início"
                                    type="date"
                                    value={ordem.dataInicio}
                                    max={ordem.dataPrazo || undefined}
                                    onChange={e => onAlterar(ordem.chave, { dataInicio: e.target.value })}
                                />
                                <CampoTexto
                                    label="Prazo *"
                                    type="date"
                                    value={ordem.dataPrazo}
                                    min={hojeInputDate()}
                                    onChange={e => onAlterar(ordem.chave, { dataPrazo: e.target.value })}
                                />
                            </div>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
};
