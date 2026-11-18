import React from 'react';
import { CampoTexto } from '../../../components/ui/form/Campos';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import type { IMeioContato } from '../../../services/leads.service';
import type { CampoEmpresa, EmpresaForm, OpcaoRepresentante, PessoaForm, TipoCliente } from '../cliente.form';
import { useMeiosContato } from '../hooks/useMeiosContato';
import { CamposContato } from './CamposContato';
import { CamposPessoa } from './CamposPessoa';
import type { RenderAnexo } from './secao.tipos';

interface SecaoEmpresasProps {
    tipo: TipoCliente;
    empresas: EmpresaForm[];
    renderAnexo: RenderAnexo;
    onAdicionar: () => void;
    onRemover: (chave: string) => void;
    onAlterar: (chave: string, campo: CampoEmpresa, valor: string) => void;
    onAlterarRepresentante: (chave: string, campo: keyof PessoaForm, valor: string) => void;
    onBuscarCnpj: (chave: string) => void;
}

/** Empresas do cliente (ADR 010): várias por cliente, e uma empresa pode ser de mais de um cliente */
export const SecaoEmpresas: React.FC<SecaoEmpresasProps> = ({ tipo, empresas, onAdicionar, ...cartao }) => {
    const meios = useMeiosContato();
    return (
        <SecaoCard
            titulo="🏢 Pessoas Jurídicas (Empresas)"
            descricao={tipo === 'PJ'
                ? 'Cliente pessoa jurídica: cadastre ao menos uma empresa.'
                : 'Opcional. Adicione as empresas em nome das quais o cliente contrata.'}
            acao={
                <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={onAdicionar}>
                    + Adicionar Empresa
                </button>
            }
        >
            {empresas.length === 0 ? (
                <p className="cel-sub">Nenhuma empresa vinculada.</p>
            ) : (
                <div className="empresas-lista">
                    {empresas.map((empresa, indice) => (
                        <EmpresaCartao key={empresa.chave} tipo={tipo} empresa={empresa} indice={indice} meios={meios} {...cartao} />
                    ))}
                </div>
            )}
        </SecaoCard>
    );
};

type EmpresaCartaoProps = Omit<SecaoEmpresasProps, 'empresas' | 'onAdicionar'> & {
    empresa: EmpresaForm;
    indice: number;
    meios: IMeioContato[];
};

const EmpresaCartao: React.FC<EmpresaCartaoProps> = ({
    tipo, empresa, indice, meios, renderAnexo, onRemover, onAlterar, onAlterarRepresentante, onBuscarCnpj,
}) => {
    const { chave } = empresa;
    const alterar = (campo: CampoEmpresa) => (e: React.ChangeEvent<HTMLInputElement>) => onAlterar(chave, campo, e.target.value);
    const nome = empresa.razaoSocial.trim() || `Empresa ${indice + 1}`;

    const opcoes: { valor: OpcaoRepresentante; rotulo: string }[] = [
        ...(tipo === 'PF' ? [{ valor: 'CLIENTE' as const, rotulo: 'O próprio cliente' }] : []),
        { valor: 'OUTRA', rotulo: 'Outra pessoa' },
        { valor: 'NENHUM', rotulo: 'Informar depois' },
    ];

    return (
        <div className="empresa-cartao">
            <div className="empresa-cartao-cabecalho">
                <h4>
                    {nome}
                    {empresa.id && <span className="cel-sub"> · empresa já cadastrada (#{empresa.id})</span>}
                </h4>
                <button
                    type="button"
                    className="vital-btn vital-btn-sm vital-btn-danger-soft"
                    onClick={() => onRemover(chave)}
                    title="Desvincular a empresa deste cliente"
                >
                    ✕ Remover
                </button>
            </div>

            <div className="form-grid">
                <CampoTexto
                    label="CNPJ *" required
                    placeholder="00.000.000/0000-00"
                    value={empresa.cnpj} onChange={alterar('cnpj')}
                    onBlur={() => onBuscarCnpj(chave)}
                    extra={renderAnexo('CNPJ', `Cópia do CNPJ - ${nome}`, 'cópia do CNPJ', chave)}
                />
                <CampoTexto
                    label="Razão Social *" required
                    placeholder="Ex: Construtora e Incorporadora Alvorada Ltda"
                    value={empresa.razaoSocial} onChange={alterar('razaoSocial')}
                />
                <CampoTexto
                    label="Nome Fantasia"
                    placeholder="Ex: Alvorada Empreendimentos"
                    value={empresa.nomeFantasia} onChange={alterar('nomeFantasia')}
                />
                <CampoTexto
                    label="Ramo de Atividade"
                    placeholder="Ex: Construção Civil, Hotelaria"
                    value={empresa.ramoAtividade} onChange={alterar('ramoAtividade')}
                />
                <CampoTexto
                    label="Contrato Social (NIRE)"
                    placeholder="Número de registro na Junta Comercial"
                    maxLength={31}
                    value={empresa.contratoSocial} onChange={alterar('contratoSocial')}
                    extra={renderAnexo('CONTRATO_SOCIAL', `Contrato social - ${nome}`, 'contrato social', chave)}
                />
            </div>

            <div className="cliente-subsecao">
                <h4>Contato na Empresa</h4>
                <div className="form-grid">
                    <CampoTexto
                        label="Nome do Contato"
                        placeholder="Ex: Joana (financeiro)"
                        value={empresa.contatoNome} onChange={alterar('contatoNome')}
                    />
                    <CamposContato
                        meioContatoId={empresa.meioContatoId}
                        contato={empresa.contato}
                        meios={meios}
                        onChange={(campo, valor) => onAlterar(chave, campo, valor)}
                        rotuloContato="Contato"
                    />
                </div>
            </div>

            <div className="cliente-subsecao">
                <h4>Representante Legal</h4>
                <div className="opcoes-escolha" role="radiogroup" aria-label={`Representante legal de ${nome}`}>
                    {opcoes.map(o => (
                        <label key={o.valor} className={`opcao-escolha${empresa.representante === o.valor ? ' is-ativa' : ''}`}>
                            <input
                                type="radio"
                                name={`representante-${chave}`}
                                checked={empresa.representante === o.valor}
                                onChange={() => onAlterar(chave, 'representante', o.valor)}
                            />
                            <span><strong>{o.rotulo}</strong></span>
                        </label>
                    ))}
                </div>

                {empresa.representante === 'NENHUM' ? (
                    <p className="cel-sub empresa-aviso">
                        Sem representante, a empresa fica cadastrada, mas não pode ser contratante de um contrato.
                    </p>
                ) : (
                    <div className="form-grid empresa-cargo">
                        <CampoTexto
                            label="Cargo do Representante"
                            placeholder="Ex: Diretor Executivo, Sócio-Administrador"
                            value={empresa.representanteCargo} onChange={alterar('representanteCargo')}
                        />
                    </div>
                )}

                {empresa.representante === 'OUTRA' && (
                    <div className="empresa-representante">
                        <CamposPessoa
                            pessoa={empresa.outro}
                            onChange={(campo, valor) => onAlterarRepresentante(chave, campo, valor)}
                            meiosContato={meios}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
