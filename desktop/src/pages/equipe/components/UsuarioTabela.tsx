import React from 'react';
import type { CargoResponse } from '../../../services/cargos.service';
import type { UsuarioResponse } from '../../../services/usuarios.service';

interface UsuarioTabelaProps {
    usuarios: UsuarioResponse[];
    cargos: CargoResponse[];
    /** ID do usuário logado: ele não pode desativar a si mesmo */
    usuarioLogadoId?: string;
    /** Usuário cujo cargo está sendo salvo */
    salvandoId: string | null;
    /** Sem o callback, a ação não aparece (usuário sem a permissão necessária) */
    onTrocarCargo?: (usuario: UsuarioResponse, valor: string) => void;
    onEditar?: (usuario: UsuarioResponse) => void;
    onDesativar?: (usuario: UsuarioResponse) => void;
    onReativar?: (usuario: UsuarioResponse) => void;
}

export const UsuarioTabela: React.FC<UsuarioTabelaProps> = ({
    usuarios, cargos, usuarioLogadoId, salvandoId, onTrocarCargo, onEditar, onDesativar, onReativar,
}) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela">
            <thead>
                <tr>
                    <th>Usuário</th>
                    <th>E-mail</th>
                    <th>Cargo</th>
                    <th className="col-acoes">Ações</th>
                </tr>
            </thead>
            <tbody>
                {usuarios.map(usuario => (
                    <tr key={usuario.id} className={usuario.ativo ? undefined : 'usuario-inativo'}>
                        <td>
                            <div className="cel-principal">
                                {usuario.username}{usuario.id === usuarioLogadoId && ' (você)'}
                            </div>
                            {!usuario.ativo && <div className="cel-sub">Desativado</div>}
                        </td>
                        <td className="cel-texto">{usuario.email}</td>
                        <td>
                            {onTrocarCargo ? (
                                <select
                                    className="vital-input sem-icone"
                                    value={usuario.cargoId ?? ''}
                                    disabled={salvandoId === usuario.id}
                                    onChange={e => onTrocarCargo(usuario, e.target.value)}
                                    aria-label={`Cargo de ${usuario.username}`}
                                >
                                    <option value="">Sem cargo</option>
                                    {cargos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                </select>
                            ) : (
                                <span className="cel-texto">{usuario.cargo?.nome ?? 'Sem cargo'}</span>
                            )}
                        </td>
                        <td className="col-acoes">
                            <div className="cel-acoes">
                                {onEditar && (
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onEditar(usuario)}>
                                        ✏️ Editar
                                    </button>
                                )}
                                {usuario.ativo && onDesativar && usuario.id !== usuarioLogadoId && (
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => onDesativar(usuario)} title="Desativar usuário">
                                        🗑️
                                    </button>
                                )}
                                {!usuario.ativo && onReativar && (
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onReativar(usuario)}>
                                        ♻️ Reativar
                                    </button>
                                )}
                            </div>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);
