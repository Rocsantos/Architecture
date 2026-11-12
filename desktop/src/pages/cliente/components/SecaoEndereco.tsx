import React from 'react';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import { SecaoFormProps } from './secao.tipos';
import { ESTADOS_BRASILEIROS } from '../cliente.form';

const opcoesUf = ESTADOS_BRASILEIROS.map(uf => ({ value: uf, label: uf }));

interface SecaoEnderecoProps extends SecaoFormProps {
    buscandoCep: boolean;
    onCepBlur: (cep: string) => void;
}

export const SecaoEndereco: React.FC<SecaoEnderecoProps> = ({ form, onChange, buscandoCep, onCepBlur }) => {
    // Com CEP informado, o backend (IEndereco) exige os demais campos
    const obrigatorio = Boolean(form.cep.trim());
    const asterisco = obrigatorio ? ' *' : '';

    return (
        <SecaoCard
            titulo="📍 Endereço do Cliente / Imóvel Principal"
            descricao="Vincula o endereço como imóvel registrado ao cliente na plataforma."
            acao={buscandoCep && <span className="cliente-status-cep">Consultando ViaCEP...</span>}
        >
            <div className="form-grid" style={{ '--form-col-min': '220px' } as React.CSSProperties}>
                <CampoTexto
                    label="CEP (Auto-busca)" name="cep"
                    placeholder="00000-000"
                    value={form.cep} onChange={onChange}
                    onBlur={e => onCepBlur(e.target.value)}
                />
                <CampoTexto
                    label={`Logradouro / Rua${asterisco}`} name="logradouro" largo required={obrigatorio}
                    placeholder="Ex: Av. Teotônio Segurado"
                    value={form.logradouro} onChange={onChange}
                />
                <CampoTexto
                    label={`Número${asterisco}`} name="numero" required={obrigatorio}
                    placeholder="Ex: 502"
                    value={form.numero} onChange={onChange}
                />
                <CampoTexto
                    label={`Bairro${asterisco}`} name="bairro" required={obrigatorio}
                    placeholder="Ex: Plano Diretor Sul"
                    value={form.bairro} onChange={onChange}
                />
                <CampoTexto
                    label={`Cidade${asterisco}`} name="cidade" required={obrigatorio}
                    placeholder="Ex: Palmas"
                    value={form.cidade} onChange={onChange}
                />
                <CampoSelect
                    label="Estado (UF)" name="estado"
                    value={form.estado} onChange={onChange}
                    opcoes={opcoesUf}
                />
                <CampoTexto
                    label="Complemento (Apto, Sala, Quadra)" name="complemento" largo
                    placeholder="Ex: Sala 304, Edifício Executive"
                    value={form.complemento} onChange={onChange}
                />
            </div>
        </SecaoCard>
    );
};
