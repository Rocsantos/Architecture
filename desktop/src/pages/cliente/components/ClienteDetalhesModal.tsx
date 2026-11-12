import React, { useEffect, useState } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { clienteBuscarPorId, ClienteResponse, empresasDoCliente } from '../../../services/clientes.service';
import { formatarCep, formatarCnpj, formatarCpf, formatarDataCalendario, formatarTelefone } from '../../../utils/formatters';

interface ClienteDetalhesModalProps {
    /** Cliente vindo da listagem, exibido enquanto a ficha completa é carregada */
    cliente: ClienteResponse;
    onFechar: () => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onEditar?: (c: ClienteResponse) => void;
}

export const ClienteDetalhesModal: React.FC<ClienteDetalhesModalProps> = ({ cliente, onFechar, onEditar }) => {
    const [detalhes, setDetalhes] = useState<ClienteResponse>(cliente);
    const [carregandoDocs, setCarregandoDocs] = useState(true);
    const [erroDocs, setErroDocs] = useState<string | null>(null);

    // GET /cliente/:id traz os documentos, que não vêm na listagem
    useEffect(() => {
        let ativo = true;
        clienteBuscarPorId(cliente.id)
            .then(c => ativo && setDetalhes(c))
            .catch(err => ativo && setErroDocs(err instanceof Error ? err.message : String(err)))
            .finally(() => ativo && setCarregandoDocs(false));
        return () => { ativo = false; };
    }, [cliente.id]);

    const { pf, imoveis, documentos } = detalhes;
    const empresas = empresasDoCliente(detalhes);

    return (
        <Modal
            titulo={`Ficha Cadastral do Cliente #${detalhes.id}`}
            onFechar={onFechar}
            acoes={
                <>
                    {onEditar && (
                        <button type="button" className="vital-btn vital-btn-primary" onClick={() => onEditar(detalhes)}>
                            ✏️ Editar Cadastro
                        </button>
                    )}
                    <button type="button" className="vital-btn vital-btn-secondary" onClick={onFechar}>
                        Fechar
                    </button>
                </>
            }
        >
            <div className="ficha-blocos">
                {pf && <div className="ficha-bloco">
                    <h4 style={{ color: 'var(--primary)' }}>👤 Pessoa Física (Titular)</h4>
                    <div className="ficha-grid">
                        <div><strong>Nome:</strong> {pf?.nome}</div>
                        <div><strong>CPF:</strong> {formatarCpf(pf?.cpf)}</div>
                        <div><strong>Nascimento:</strong> {formatarDataCalendario(pf?.dataNascimento)}</div>
                        <div><strong>Estado Civil:</strong> {pf?.estadocivil?.desc || 'Não informado'}</div>
                    </div>
                    {pf?.rg?.rg && (
                        <div className="ficha-divisor">
                            <strong>RG:</strong> {pf.rg.rg} ({pf.rg.orgao}/{pf.rg.uf}) - Emissão: {formatarDataCalendario(pf.rg.dataEmissao)}
                        </div>
                    )}
                </div>}

                {empresas.map(pj => (
                    <div key={pj.id} className="ficha-bloco">
                        <h4 style={{ color: 'var(--accent-purple)' }}>🏢 Pessoa Jurídica (Empresa)</h4>
                        <div className="ficha-grid">
                            <div className="form-span-2"><strong>Razão Social:</strong> {pj.razaoSocial}</div>
                            {pj.nomeFantasia && <div className="form-span-2"><strong>Nome Fantasia:</strong> {pj.nomeFantasia}</div>}
                            <div><strong>CNPJ:</strong> {formatarCnpj(pj.cnpj)}</div>
                            {pj.contratoSocial && <div><strong>Contrato Social (NIRE):</strong> {pj.contratoSocial}</div>}
                            {pj.ramoAtividade && <div><strong>Ramo:</strong> {pj.ramoAtividade}</div>}
                            <div className="form-span-2">
                                <strong>Representante:</strong>{' '}
                                {pj.representante
                                    ? `${pj.representante.nome} (CPF ${formatarCpf(pj.representante.cpf)})${pj.representanteCargo ? ` · ${pj.representanteCargo}` : ''}`
                                    : 'não informado — necessário para emitir contrato em nome da empresa'}
                            </div>
                            {(pj.contatoNome || pj.contato) && (
                                <div className="form-span-2">
                                    <strong>Contato:</strong> {[pj.contatoNome, pj.contato].filter(Boolean).join(' · ')}
                                </div>
                            )}
                        </div>
                    </div>
                ))}

                <div className="ficha-bloco">
                    <h4>📱 Contatos</h4>
                    <div className="ficha-grid">
                        <div><strong>E-mail:</strong> {detalhes.email || '—'}</div>
                        <div><strong>Celular:</strong> {formatarTelefone(detalhes.celular)}</div>
                        {detalhes.telefone && <div><strong>Telefone:</strong> {formatarTelefone(detalhes.telefone)}</div>}
                    </div>
                </div>

                {imoveis && imoveis.length > 0 && (
                    <div className="ficha-bloco">
                        <h4 style={{ color: 'var(--accent-gold)' }}>📍 Imóvel / Endereço</h4>
                        {imoveis.map(({ id, endereco }) => (
                            <div key={id} className="ficha-grid">
                                <div className="form-span-2">
                                    <strong>Logradouro:</strong> {endereco.logradouro}, nº {endereco.numero}
                                    {endereco.complemento ? ` (${endereco.complemento})` : ''}
                                </div>
                                <div><strong>Bairro:</strong> {endereco.bairro}</div>
                                <div><strong>Cidade / UF:</strong> {endereco.cidade} - {endereco.estado}</div>
                                <div><strong>CEP:</strong> {formatarCep(endereco.cep)}</div>
                            </div>
                        ))}
                    </div>
                )}

                <div className="ficha-bloco">
                    <h4>📂 Documentos Arquivados</h4>
                    {carregandoDocs ? (
                        <span className="cel-sub">Carregando documentos...</span>
                    ) : erroDocs ? (
                        <span className="cel-sub">Não foi possível carregar os documentos: {erroDocs}</span>
                    ) : documentos && documentos.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {documentos.map(doc => (
                                <div key={doc.id}>
                                    <strong>{doc.descricao}</strong>
                                    <div className="ficha-documento">{doc.localizado}</div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <span className="cel-sub">Nenhum documento arquivado.</span>
                    )}
                </div>
            </div>
        </Modal>
    );
};
