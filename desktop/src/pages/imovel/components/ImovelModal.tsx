import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { Alert } from '../../../components/ui/Alert';
import { CampoSelect, CampoTexto } from '../../../components/ui/form/Campos';
import { Modal } from '../../../components/ui/Modal';
import { nomeDoCliente } from '../../../services/clientes.service';
import type { TipoDocumento } from '../../../services/documentos.service';
import { descreverImovel } from '../../../services/imoveis.service';
import { formatarCnpj, somenteDigitos } from '../../../utils/formatters';
import { ESTADOS_BRASILEIROS } from '../../cliente/cliente.form';
import { AnexoDocumentoButton } from '../../cliente/components/AnexoDocumentoButton';
import { CamposContato } from '../../cliente/components/CamposContato';
import { CamposPessoa } from '../../cliente/components/CamposPessoa';
import { useImovelForm, type OpcoesImovelForm } from '../hooks/useImovelForm';
import type { OpcaoProprietario } from '../imovel.form';

const opcoesUf = ESTADOS_BRASILEIROS.map(uf => ({ value: uf, label: uf }));

/** Descrição gravada no backend para cada anexo da modal */
const DESCRICAO: Partial<Record<TipoDocumento, string>> = {
    ESCRITURA: 'Escritura do imóvel',
    PLANTA_HABITE_SE: 'Planta / Habite-se do imóvel',
    CPF: 'Cópia do CPF do proprietário',
    RG: 'Cópia do RG do proprietário',
    CNPJ: 'Cópia do CNPJ da empresa proprietária',
    CONTRATO_SOCIAL: 'Contrato social da empresa proprietária',
};

interface ImovelModalProps extends OpcoesImovelForm {
    rotuloConfirmar: string;
    onFechar: () => void;
}

/**
 * Cadastro e edição de imóvel (ADR 011): endereço, tipo, áreas, documentos, proprietário e contato dele.
 * Fica num portal no `body`, porque pode abrir de dentro do formulário de cliente.
 */
export const ImovelModal: React.FC<ImovelModalProps> = ({ rotuloConfirmar, onFechar, ...opcoes }) => {
    const idFormulario = useId();
    const { contexto, imovelId } = opcoes;
    const {
        form, documentos, arquivados, copias, tipos, meios, sugestoes, carregando, erroCarregamento, erro, fecharErro,
        salvando, buscandoCep, alterar, alterarProprietario, alterarOutraPf, alterarOutraPj, sairDoCep,
        buscarEmpresaProprietaria, anexar, removerAnexo, confirmar, vincular,
    } = useImovelForm(opcoes);

    const anexo = (tipo: TipoDocumento, rotulo: string, jaArquivado: boolean) => {
        const descricao = DESCRICAO[tipo] ?? rotulo;
        return (
            <AnexoDocumentoButton
                tipo={tipo}
                descricao={descricao}
                rotulo={rotulo}
                pendente={documentos.find(d => d.tipoDocumento === tipo)}
                jaArquivado={jaArquivado}
                onAnexar={anexar}
                onRemover={removerAnexo}
            />
        );
    };
    const arquivado = (tipo: TipoDocumento) => arquivados.some(d => d.descricao === DESCRICAO[tipo]);

    const opcoesDono: { valor: OpcaoProprietario; rotulo: string; detalhe?: string }[] = [
        { valor: 'NENHUM', rotulo: 'Não informado' },
        ...(contexto.pessoaFisica ? [{ valor: 'CLIENTE' as const, rotulo: 'O próprio cliente', detalhe: contexto.pessoaFisica.nome }] : []),
        ...(contexto.empresas.length ? [{ valor: 'EMPRESA_CLIENTE' as const, rotulo: 'Empresa do cliente' }] : []),
        { valor: 'OUTRA_PF', rotulo: 'Outra pessoa física' },
        { valor: 'OUTRA_PJ', rotulo: 'Outra empresa' },
    ];

    const acoes = (
        <>
            <button type="button" className="vital-btn vital-btn-ghost" onClick={onFechar} disabled={salvando}>
                Cancelar
            </button>
            <button type="submit" form={idFormulario} className="vital-btn vital-btn-primary" disabled={salvando || carregando || Boolean(erroCarregamento)}>
                {salvando ? 'Salvando...' : rotuloConfirmar}
            </button>
        </>
    );

    const conteudo = () => {
        if (carregando) {
            return (
                <div className="estado-lista">
                    <div className="loading-spinner-ring" />
                    <p>Carregando imóvel...</p>
                </div>
            );
        }
        if (erroCarregamento) {
            return <Alert type="error" title="Não foi possível carregar o imóvel">{erroCarregamento}</Alert>;
        }
        return (
            <form
                id={idFormulario}
                onSubmit={e => {
                    // O formulário de cliente é o pai na árvore do React: o envio não pode chegar até ele
                    e.preventDefault();
                    e.stopPropagation();
                    confirmar();
                }}
            >
                {erro && <Alert type="error" onClose={fecharErro}>{erro}</Alert>}

                <div className="cliente-subsecao imovel-secao-primeira">
                    <h4>📍 Endereço {buscandoCep && <span className="cliente-status-cep">Consultando ViaCEP...</span>}</h4>
                    <div className="form-grid" style={{ '--form-col-min': '200px' } as React.CSSProperties}>
                        <CampoTexto
                            label="CEP *" required placeholder="00000-000"
                            value={form.cep} onChange={e => alterar('cep', e.target.value)}
                            onBlur={e => sairDoCep(e.target.value)}
                        />
                        <CampoTexto
                            label="Logradouro *" required largo placeholder="Ex: Av. Teotônio Segurado"
                            value={form.logradouro} onChange={e => alterar('logradouro', e.target.value)}
                        />
                        <CampoTexto
                            label="Número *" required maxLength={10} placeholder="Ex: 502 ou S/N"
                            value={form.numero} onChange={e => alterar('numero', e.target.value)}
                        />
                        <CampoTexto
                            label="Complemento" placeholder="Ex: Apto 12, Quadra 3"
                            value={form.complemento} onChange={e => alterar('complemento', e.target.value)}
                        />
                        <CampoTexto
                            label="Bairro *" required
                            value={form.bairro} onChange={e => alterar('bairro', e.target.value)}
                        />
                        <CampoTexto
                            label="Cidade *" required
                            value={form.cidade} onChange={e => alterar('cidade', e.target.value)}
                        />
                        <CampoSelect
                            label="UF *" value={form.estado} onChange={e => alterar('estado', e.target.value)}
                            opcoes={opcoesUf}
                        />
                    </div>

                    {!imovelId && sugestoes.length > 0 && (
                        <div className="imovel-sugestoes">
                            <strong>Já há imóvel cadastrado neste CEP.</strong>
                            <p className="cel-sub">Se for o mesmo, vincule-o a este cliente em vez de cadastrar outro.</p>
                            {sugestoes.map(i => (
                                <div key={i.id} className="imovel-sugestao">
                                    <div>
                                        <div className="cel-texto">{descreverImovel(i)}</div>
                                        <div className="cel-sub">
                                            {i.tipo?.nome ?? 'Tipo não informado'} · Cliente(s): {i.clientes.map(v => nomeDoCliente(v.cliente)).join(', ') || 'nenhum'}
                                        </div>
                                    </div>
                                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => vincular(i)} disabled={salvando}>
                                        🔗 Vincular este
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="cliente-subsecao">
                    <h4>🏠 Características</h4>
                    <div className="form-grid" style={{ '--form-col-min': '200px' } as React.CSSProperties}>
                        <CampoSelect
                            label="Tipo *" value={form.tipoImovelId} onChange={e => alterar('tipoImovelId', e.target.value)}
                            opcoes={[{ value: '', label: 'Selecione...' }, ...tipos.map(t => ({ value: t.id, label: t.nome }))]}
                        />
                        <CampoTexto
                            label="Área total (m²)" inputMode="decimal" placeholder="Ex: 250,5"
                            value={form.areaTotal} onChange={e => alterar('areaTotal', e.target.value)}
                        />
                        <CampoTexto
                            label="Área útil (m²)" inputMode="decimal" placeholder="Ex: 180"
                            value={form.areaUtil} onChange={e => alterar('areaUtil', e.target.value)}
                        />
                    </div>
                </div>

                <div className="cliente-subsecao">
                    <h4>📂 Documentos do Imóvel</h4>
                    <div className="imovel-anexos">
                        {anexo('ESCRITURA', 'escritura', arquivado('ESCRITURA'))}
                        {anexo('PLANTA_HABITE_SE', 'planta / habite-se', arquivado('PLANTA_HABITE_SE'))}
                    </div>
                    {arquivados.length > 0 && (
                        <div className="imovel-arquivados">
                            {arquivados.map(d => (
                                <div key={d.id}>
                                    <strong>{d.descricao}</strong>
                                    <div className="ficha-documento">{d.localizado}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="cliente-subsecao">
                    <h4>🔑 Proprietário</h4>
                    <div className="opcoes-escolha" role="radiogroup" aria-label="Proprietário do imóvel">
                        {opcoesDono.map(o => (
                            <label key={o.valor} className={`opcao-escolha${form.proprietario === o.valor ? ' is-ativa' : ''}`}>
                                <input
                                    type="radio"
                                    name={`proprietario-${idFormulario}`}
                                    checked={form.proprietario === o.valor}
                                    onChange={() => alterarProprietario(o.valor)}
                                />
                                <span>
                                    <strong>{o.rotulo}</strong>
                                    {o.detalhe && <small>{o.detalhe}</small>}
                                </span>
                            </label>
                        ))}
                    </div>

                    {form.proprietario === 'EMPRESA_CLIENTE' && (
                        <div className="form-grid empresa-cargo">
                            <CampoSelect
                                label="Empresa *" largo
                                value={form.empresaClienteCnpj} onChange={e => alterar('empresaClienteCnpj', e.target.value)}
                                opcoes={[
                                    { value: '', label: 'Selecione...' },
                                    ...contexto.empresas.map(e => ({
                                        value: somenteDigitos(e.cnpj),
                                        label: `${e.razaoSocial || 'Empresa sem razão social'} — CNPJ ${formatarCnpj(e.cnpj)}`,
                                    })),
                                ]}
                            />
                        </div>
                    )}

                    {form.proprietario === 'OUTRA_PF' && (
                        <div className="empresa-representante">
                            <CamposPessoa
                                pessoa={form.outraPf}
                                onChange={alterarOutraPf}
                                anexoCpf={anexo('CPF', 'cópia do CPF', Boolean(copias.CPF))}
                                anexoRg={anexo('RG', 'cópia do RG', Boolean(copias.RG))}
                            />
                        </div>
                    )}

                    {form.proprietario === 'OUTRA_PJ' && (
                        <div className="form-grid empresa-representante">
                            <CampoTexto
                                label="CNPJ *" required placeholder="00.000.000/0000-00"
                                value={form.outraPj.cnpj} onChange={e => alterarOutraPj('cnpj', e.target.value)}
                                onBlur={buscarEmpresaProprietaria}
                                extra={anexo('CNPJ', 'cópia do CNPJ', Boolean(copias.CNPJ))}
                            />
                            <CampoTexto
                                label="Razão Social *" required
                                value={form.outraPj.razaoSocial} onChange={e => alterarOutraPj('razaoSocial', e.target.value)}
                                extra={anexo('CONTRATO_SOCIAL', 'contrato social', Boolean(copias.CONTRATO_SOCIAL))}
                            />
                            <CampoTexto
                                label="Nome Fantasia"
                                value={form.outraPj.nomeFantasia} onChange={e => alterarOutraPj('nomeFantasia', e.target.value)}
                            />
                        </div>
                    )}
                </div>

                <div className="cliente-subsecao">
                    <h4>📞 Contato do Proprietário</h4>
                    <div className="form-grid">
                        <CamposContato
                            meioContatoId={form.meioContatoId}
                            contato={form.contato}
                            meios={meios}
                            onChange={alterar}
                        />
                    </div>
                </div>
            </form>
        );
    };

    return createPortal(
        <Modal
            titulo={imovelId ? `Imóvel #${imovelId}` : 'Novo Imóvel'}
            larguraMaxima="880px"
            onFechar={onFechar}
            bloqueado={salvando}
            acoes={acoes}
        >
            {conteudo()}
        </Modal>,
        document.body,
    );
};
