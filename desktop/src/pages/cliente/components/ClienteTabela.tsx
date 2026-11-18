import React from 'react';
import { ehClienteSoPJ, empresasDoCliente, nomeDoCliente, type ClienteResponse } from '../../../services/clientes.service';
import { formatarCnpj, formatarCpf, formatarDataBR, formatarTelefone } from '../../../utils/formatters';

/** Cliente só pessoa jurídica (sem PF), para o filtro e o selo de tipo */
export const ehClientePJ = ehClienteSoPJ;

export const nomeExibicaoCliente = nomeDoCliente;

interface ClienteTabelaProps {
    clientes: ClienteResponse[];
    onDetalhes: (c: ClienteResponse) => void;
    /** Sem o callback, a ação não aparece (usuário sem o papel necessário) */
    onEditar?: (c: ClienteResponse) => void;
    onDesativar?: (c: ClienteResponse) => void;
}

export const ClienteTabela: React.FC<ClienteTabelaProps> = ({ clientes, ...acoes }) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela">
            <thead>
                <tr>
                    <th>Cliente / Empresa</th>
                    <th>Tipo</th>
                    <th>Documentos & Anexos</th>
                    <th>Contatos</th>
                    <th>Imóvel / Endereço</th>
                    <th>Cadastrado Em</th>
                    <th className="col-acoes">Ações</th>
                </tr>
            </thead>
            <tbody>
                {clientes.map(cliente => (
                    <ClienteLinha key={cliente.id} cliente={cliente} {...acoes} />
                ))}
            </tbody>
        </table>
    </div>
);

type ClienteLinhaProps = Omit<ClienteTabelaProps, 'clientes'> & { cliente: ClienteResponse };

const ClienteLinha: React.FC<ClienteLinhaProps> = ({ cliente, onDetalhes, onEditar, onDesativar }) => {
    const ehPJ = ehClientePJ(cliente);
    const { pf } = cliente;
    const empresas = empresasDoCliente(cliente);
    const pj = empresas[0];
    const end = cliente.imoveis?.[0]?.imovel;

    return (
        <tr>
            {/* Nome e subtítulo de acordo com o modelo */}
            <td>
                {ehPJ ? (
                    <>
                        <div className="cel-principal">{pj?.razaoSocial}</div>
                        {pj?.nomeFantasia && <div className="cel-sub">Fantasia: {pj.nomeFantasia}</div>}
                        <div className="cel-sub">
                            Rep: {pj?.representante?.nome ?? 'não informado'}
                            {pj?.representante && ` (${pj.representanteCargo || 'Responsável'})`}
                        </div>
                    </>
                ) : (
                    <>
                        <div className="cel-principal">{pf?.nome}</div>
                        <div className="cel-sub">{pf?.estadocivil?.desc || 'Pessoa Física'}</div>
                    </>
                )}
                {empresas.length > (ehPJ ? 1 : 0) && (
                    <div className="cel-sub">
                        🏢 {empresas.slice(ehPJ ? 1 : 0).map(e => e.nomeFantasia || e.razaoSocial).join(', ')}
                    </div>
                )}
            </td>

            <td>
                <span className={`badge-tipo${ehPJ ? ' is-pj' : ''}`}>{ehPJ ? '🏢 Jurídica' : '👤 Física'}</span>
            </td>

            {/* Documentos (CPF, RG, CNPJ com badges de anexo) */}
            <td>
                {ehPJ ? (
                    <>
                        <div className="cel-texto cel-mono">CNPJ: {formatarCnpj(pj?.cnpj)}</div>
                        {pj?.representante && <div className="cel-sub cel-mono">CPF Rep: {formatarCpf(pj.representante.cpf)}</div>}
                    </>
                ) : (
                    <>
                        <div className="cel-texto cel-mono">CPF: {formatarCpf(pf?.cpf)}</div>
                        {pf?.rg?.rg && (
                            <div className="cel-sub cel-mono">RG: {pf.rg.rg} ({pf.rg.orgao}/{pf.rg.uf})</div>
                        )}
                    </>
                )}
                <div className="cel-badges">
                    {pf?.copiaCpf && <span className="badge-copia">✓ Cópia CPF</span>}
                    {pf?.rg?.copiaRg && <span className="badge-copia">✓ Cópia RG</span>}
                    {empresas.some(e => e.copiaCnpj) && <span className="badge-copia">✓ Cópia CNPJ</span>}
                    {empresas.some(e => e.copiaContratoSocial) && <span className="badge-copia">✓ Contrato Social</span>}
                </div>
            </td>

            <td>
                <div className="cel-texto">{cliente.email || '—'}</div>
                <div className="cel-sub">📱 {formatarTelefone(cliente.celular || cliente.telefone)}</div>
            </td>

            <td>
                {end ? (
                    <>
                        <div className="cel-texto">{end.cidade} - {end.estado}</div>
                        <div className="cel-sub">{end.logradouro}, {end.numero}</div>
                        {(cliente.imoveis?.length ?? 0) > 1 && (
                            <div className="cel-sub">+ {(cliente.imoveis?.length ?? 0) - 1} imóvel(is)</div>
                        )}
                    </>
                ) : (
                    <span className="cel-sub">Sem imóvel cadastrado</span>
                )}
            </td>

            <td className="cel-sub">{formatarDataBR(cliente.criadoEm)}</td>

            <td className="col-acoes">
                <div className="cel-acoes">
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onDetalhes(cliente)} title="Ver detalhes da ficha cadastral">
                        👁️ Detalhes
                    </button>
                    {onEditar && (
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onEditar(cliente)} title="Editar dados">
                            ✏️ Editar
                        </button>
                    )}
                    {onDesativar && (
                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={() => onDesativar(cliente)} title="Desativar cliente">
                            🗑️
                        </button>
                    )}
                </div>
            </td>
        </tr>
    );
};
