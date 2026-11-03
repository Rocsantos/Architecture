import React from 'react';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import { RenderAnexo, SecaoFormProps } from './SecaoCard';

interface SecaoPessoaJuridicaProps extends SecaoFormProps {
    renderAnexo: RenderAnexo;
    /** Cliente em edição já possui PJ vinculada (desmarcar irá desvinculá-la) */
    possuiPjVinculada: boolean;
}

export const SecaoPessoaJuridica: React.FC<SecaoPessoaJuridicaProps> = ({ form, onChange, renderAnexo, possuiPjVinculada }) => (
    <SecaoCard
        titulo="🏢 Pessoa Jurídica (Empresa)"
        descricao={possuiPjVinculada && !form.ehEmpresa
            ? 'Ao salvar, a empresa atual será desvinculada deste cliente.'
            : 'Ative caso o cliente seja contratado ou representado por uma empresa.'}
        acao={
            <label className={`cliente-toggle-empresa${form.ehEmpresa ? ' is-ativo' : ''}`}>
                <input type="checkbox" name="ehEmpresa" checked={form.ehEmpresa} onChange={onChange} />
                {form.ehEmpresa ? 'Vínculo com Empresa Ativo' : 'Adicionar Pessoa Jurídica'}
            </label>
        }
    >
        {form.ehEmpresa && (
            <div className="form-grid">
                <CampoTexto
                    label="CNPJ *" name="cnpj" required
                    placeholder="00.000.000/0000-00"
                    value={form.cnpj} onChange={onChange}
                    extra={renderAnexo('CNPJ', 'Cópia do CNPJ', 'cópia do CNPJ')}
                />
                <CampoTexto
                    label="Razão Social *" name="razaoSocial" required
                    placeholder="Ex: Construtora e Incorporadora Alvorada Ltda"
                    value={form.razaoSocial} onChange={onChange}
                />
                <CampoTexto
                    label="Nome Fantasia" name="nomeFantasia"
                    placeholder="Ex: Alvorada Empreendimentos"
                    value={form.nomeFantasia} onChange={onChange}
                />
                <CampoTexto
                    label="Cargo do Representante na Empresa" name="representanteCargo"
                    placeholder="Ex: Diretor Executivo, Sócio Administrador"
                    value={form.representanteCargo} onChange={onChange}
                />
                <CampoTexto
                    label="Inscrição Municipal" name="inscricaoMunicipal"
                    placeholder="Número da Inscrição Municipal"
                    value={form.inscricaoMunicipal} onChange={onChange}
                    extra={renderAnexo('INSCRICAO', 'Cópia da Inscrição Municipal', 'cópia da Inscrição')}
                />
                <CampoTexto
                    label="Ramo de Atividade" name="ramoAtividade"
                    placeholder="Ex: Construção Civil, Hotelaria"
                    value={form.ramoAtividade} onChange={onChange}
                />
            </div>
        )}
    </SecaoCard>
);
