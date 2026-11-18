import React from 'react';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import type { IMeioContato } from '../../../services/leads.service';

interface CamposContatoProps {
    meioContatoId: string;
    contato: string;
    meios: IMeioContato[];
    onChange: (campo: 'meioContatoId' | 'contato', valor: string) => void;
    rotuloContato?: string;
}

/** Canal da tabela MeioContato e o contato nele (ADR 011): da pessoa, da empresa ou do proprietário do imóvel */
export const CamposContato: React.FC<CamposContatoProps> = ({ meioContatoId, contato, meios, onChange, rotuloContato = 'Contato' }) => (
    <>
        <CampoSelect
            label={`Canal${contato.trim() ? ' *' : ''}`}
            value={meioContatoId}
            onChange={e => onChange('meioContatoId', e.target.value)}
            opcoes={[{ value: '', label: 'Sem canal' }, ...meios.map(m => ({ value: m.id, label: m.nome }))]}
        />
        <CampoTexto
            label={rotuloContato}
            placeholder="Número, e-mail ou perfil"
            maxLength={255}
            value={contato}
            onChange={e => onChange('contato', e.target.value)}
        />
    </>
);
