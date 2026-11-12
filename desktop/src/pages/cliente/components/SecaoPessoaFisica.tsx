import React from 'react';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import type { ClienteFormState, PessoaForm } from '../cliente.form';
import { CamposPessoa } from './CamposPessoa';
import type { RenderAnexo } from './secao.tipos';

interface SecaoPessoaFisicaProps {
    form: ClienteFormState;
    onChange: (campo: keyof PessoaForm, valor: string) => void;
    renderAnexo: RenderAnexo;
}

export const SecaoPessoaFisica: React.FC<SecaoPessoaFisicaProps> = ({ form, onChange, renderAnexo }) => (
    <SecaoCard
        titulo="👤 Pessoa Física (Titular)"
        descricao="Dados do cliente. Ele pode ser também o representante legal das empresas abaixo."
    >
        <CamposPessoa
            pessoa={form}
            onChange={onChange}
            anexoCpf={renderAnexo('CPF', 'Cópia do CPF', 'cópia do CPF')}
            anexoRg={renderAnexo('RG', 'Cópia do RG', 'cópia do RG')}
        />
    </SecaoCard>
);
