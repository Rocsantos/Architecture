import React from 'react';
import type { IPermissao } from '../../../services/auth.service';
import { Acao, ACOES, acoesDaEntidade } from '../../../services/permissoes.service';
import type { ChecklistForm } from '../cargo.form';

interface ChecklistPermissoesProps {
    catalogo: IPermissao[];
    checklist: ChecklistForm;
    onAlternar: (permissaoId: number, acao: Acao) => void;
}

/** Uma linha por permissão do catálogo e uma coluna por ação. Excluir significa desativar o registro. */
export const ChecklistPermissoes: React.FC<ChecklistPermissoesProps> = ({ catalogo, checklist, onAlternar }) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela checklist-permissoes">
            <thead>
                <tr>
                    <th>Permissão</th>
                    {ACOES.map(({ chave, rotulo }) => <th key={chave} className="checklist-acao">{rotulo}</th>)}
                </tr>
            </thead>
            <tbody>
                {catalogo.map(({ id, entidade, nome, descricao }) => {
                    const acoes = acoesDaEntidade(entidade);
                    return (
                        <tr key={id}>
                            <td>
                                <div className="cel-principal">{nome}</div>
                                {descricao && <div className="cel-sub">{descricao}</div>}
                            </td>
                            {ACOES.map(({ chave: acao, rotulo: rotuloAcao }) => (
                                <td key={acao} className="checklist-acao">
                                    {acoes.includes(acao) ? (
                                        <input
                                            type="checkbox"
                                            checked={checklist[id][acao]}
                                            onChange={() => onAlternar(id, acao)}
                                            aria-label={`${rotuloAcao} em ${nome}`}
                                        />
                                    ) : (
                                        <span className="cel-sub">—</span>
                                    )}
                                </td>
                            ))}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    </div>
);
