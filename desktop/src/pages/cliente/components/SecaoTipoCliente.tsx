import React from 'react';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import type { TipoCliente } from '../cliente.form';

interface SecaoTipoClienteProps {
    tipo: TipoCliente;
    onAlterar: (tipo: TipoCliente) => void;
    /** Na edição, o tipo fica fixo */
    bloqueado: boolean;
}

const OPCOES: { valor: TipoCliente; rotulo: string; dica: string }[] = [
    { valor: 'PF', rotulo: '👤 Pessoa Física', dica: 'Pessoa com CPF, que pode ter empresas vinculadas' },
    { valor: 'PJ', rotulo: '🏢 Somente Pessoa Jurídica', dica: 'Empresa sem pessoa física como cliente' },
];

export const SecaoTipoCliente: React.FC<SecaoTipoClienteProps> = ({ tipo, onAlterar, bloqueado }) => (
    <SecaoCard
        titulo="🪪 Tipo de Cliente"
        descricao={bloqueado ? 'O tipo é definido no cadastro e não muda na edição.' : 'Escolha como o cliente será cadastrado.'}
    >
        <div className="opcoes-escolha" role="radiogroup" aria-label="Tipo de cliente">
            {OPCOES.map(o => (
                <label key={o.valor} className={`opcao-escolha${tipo === o.valor ? ' is-ativa' : ''}`}>
                    <input
                        type="radio"
                        name="tipoCliente"
                        checked={tipo === o.valor}
                        disabled={bloqueado}
                        onChange={() => onAlterar(o.valor)}
                    />
                    <span>
                        <strong>{o.rotulo}</strong>
                        <small>{o.dica}</small>
                    </span>
                </label>
            ))}
        </div>
    </SecaoCard>
);
