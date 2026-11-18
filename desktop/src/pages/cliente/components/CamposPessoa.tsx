import React from 'react';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import type { IMeioContato } from '../../../services/leads.service';
import { ESTADOS_BRASILEIROS, ESTADOS_CIVIS, PessoaForm } from '../cliente.form';
import { CamposContato } from './CamposContato';

const opcoesEstadoCivil = ESTADOS_CIVIS.map(ec => ({ value: ec.id, label: ec.desc }));
const opcoesUf = ESTADOS_BRASILEIROS.map(uf => ({ value: uf, label: uf }));

interface CamposPessoaProps {
    pessoa: PessoaForm;
    onChange: (campo: keyof PessoaForm, valor: string) => void;
    /** Botões de anexo de CPF e RG (titular do cliente e proprietário de imóvel) */
    anexoCpf?: React.ReactNode;
    anexoRg?: React.ReactNode;
    /** Com a lista de canais, mostra o contato da pessoa (ADR 011). O titular usa os contatos do cliente. */
    meiosContato?: IMeioContato[];
}

/** Nome, CPF, nascimento, estado civil, RG e contato: o titular do cliente, o representante de uma empresa ou o proprietário de um imóvel */
export const CamposPessoa: React.FC<CamposPessoaProps> = ({ pessoa, onChange, anexoCpf, anexoRg, meiosContato }) => {
    const rgInformado = Boolean(pessoa.rgNumero.trim());
    const alterar = (campo: keyof PessoaForm) =>
        (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange(campo, e.target.value);

    return (
        <>
            <div className="form-grid">
                <CampoTexto
                    label="Nome Completo *" required largo
                    placeholder="Ex: Carlos Eduardo de Oliveira"
                    value={pessoa.nome} onChange={alterar('nome')}
                />
                <CampoTexto
                    label="CPF *" required
                    placeholder="000.000.000-00"
                    value={pessoa.cpf} onChange={alterar('cpf')}
                    extra={anexoCpf}
                />
                <CampoTexto
                    label="Data de Nascimento" type="date"
                    value={pessoa.dataNascimento} onChange={alterar('dataNascimento')}
                />
                <CampoSelect
                    label="Estado Civil"
                    value={pessoa.estadoCivilId} onChange={alterar('estadoCivilId')}
                    opcoes={opcoesEstadoCivil}
                />
            </div>

            <div className="cliente-subsecao">
                <h4>Documento de Identidade (RG)</h4>
                <div className="form-grid form-grid-estreito">
                    <CampoTexto
                        label="Número do RG"
                        placeholder="Ex: 12.345.678-9"
                        value={pessoa.rgNumero} onChange={alterar('rgNumero')}
                        extra={anexoRg}
                    />
                    <CampoTexto
                        label={`Órgão Emissor${rgInformado ? ' *' : ''}`}
                        required={rgInformado}
                        placeholder="Ex: SSP, DETRAN"
                        value={pessoa.rgOrgao} onChange={alterar('rgOrgao')}
                    />
                    <CampoSelect
                        label="UF do RG"
                        value={pessoa.rgUf} onChange={alterar('rgUf')}
                        opcoes={opcoesUf}
                    />
                    <CampoTexto
                        label={`Data de Emissão${rgInformado ? ' *' : ''}`} type="date"
                        required={rgInformado}
                        value={pessoa.rgDataEmissao} onChange={alterar('rgDataEmissao')}
                    />
                </div>
            </div>

            {meiosContato && (
                <div className="cliente-subsecao">
                    <h4>Contato</h4>
                    <div className="form-grid">
                        <CamposContato
                            meioContatoId={pessoa.meioContatoId}
                            contato={pessoa.contato}
                            meios={meiosContato}
                            onChange={onChange}
                        />
                    </div>
                </div>
            )}
        </>
    );
};
