import React from 'react';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import { RenderAnexo, SecaoFormProps } from './SecaoCard';
import { ESTADOS_BRASILEIROS, ESTADOS_CIVIS } from '../cliente.form';

const opcoesEstadoCivil = ESTADOS_CIVIS.map(ec => ({ value: ec.id, label: ec.desc }));
const opcoesUf = ESTADOS_BRASILEIROS.map(uf => ({ value: uf, label: uf }));

export const SecaoPessoaFisica: React.FC<SecaoFormProps & { renderAnexo: RenderAnexo }> = ({ form, onChange, renderAnexo }) => {
    const rgInformado = Boolean(form.rgNumero.trim());

    return (
        <SecaoCard
            titulo="👤 Pessoa Física (Titular / Representante Legal)"
            descricao="Conforme a regra de negócio do backend, todo cliente possui obrigatoriamente uma Pessoa Física vinculada."
        >
            <div className="form-grid">
                <CampoTexto
                    label="Nome Completo *" name="nome" required largo
                    placeholder="Ex: Carlos Eduardo de Oliveira"
                    value={form.nome} onChange={onChange}
                />
                <CampoTexto
                    label="CPF *" name="cpf" required
                    placeholder="000.000.000-00"
                    value={form.cpf} onChange={onChange}
                    extra={renderAnexo('CPF', 'Cópia do CPF', 'cópia do CPF')}
                />
                <CampoTexto
                    label="Data de Nascimento" name="dataNascimento" type="date"
                    value={form.dataNascimento} onChange={onChange}
                />
                <CampoSelect
                    label="Estado Civil" name="estadoCivilId"
                    value={form.estadoCivilId} onChange={onChange}
                    opcoes={opcoesEstadoCivil}
                />
            </div>

            <div className="cliente-subsecao">
                <h4>Documento de Identidade (RG)</h4>
                <div className="form-grid" style={{ '--form-col-min': '200px' } as React.CSSProperties}>
                    <CampoTexto
                        label="Número do RG" name="rgNumero"
                        placeholder="Ex: 12.345.678-9"
                        value={form.rgNumero} onChange={onChange}
                        extra={renderAnexo('RG', 'Cópia do RG', 'cópia do RG')}
                    />
                    <CampoTexto
                        label={`Órgão Emissor${rgInformado ? ' *' : ''}`} name="rgOrgao"
                        required={rgInformado}
                        placeholder="Ex: SSP, DETRAN"
                        value={form.rgOrgao} onChange={onChange}
                    />
                    <CampoSelect
                        label="UF do RG" name="rgUf"
                        value={form.rgUf} onChange={onChange}
                        opcoes={opcoesUf}
                    />
                    <CampoTexto
                        label={`Data de Emissão${rgInformado ? ' *' : ''}`} name="rgDataEmissao" type="date"
                        required={rgInformado}
                        value={form.rgDataEmissao} onChange={onChange}
                    />
                </div>
            </div>
        </SecaoCard>
    );
};
