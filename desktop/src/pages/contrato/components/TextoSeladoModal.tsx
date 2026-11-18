import React from 'react';
import { Modal } from '../../../components/ui/Modal';
import { DocumentoSelado, IRetratoContrato, rotuloSelado } from '../../../services/contratos.service';
import { descreverImovel, formatarArea } from '../../../services/imoveis.service';
import { formatarCep, formatarCnpj, formatarCpf, formatarDataBR, formatarTelefone } from '../../../utils/formatters';

interface TextoSeladoModalProps {
    selado: DocumentoSelado;
    onFechar: () => void;
}

/** CPF ou CNPJ formatado, pelo número de dígitos */
const formatarDocumento = (doc: string) => (doc.replace(/\D/g, '').length > 11 ? formatarCnpj(doc) : formatarCpf(doc));

/** Dados do cadastro gravados no selo (ADR 012), como estavam naquele momento */
const RetratoSelado: React.FC<{ retrato: IRetratoContrato }> = ({ retrato: r }) => {
    const areas = [
        r.imovelAreaTotal && `${formatarArea(r.imovelAreaTotal)} total`,
        r.imovelAreaUtil && `${formatarArea(r.imovelAreaUtil)} útil`,
    ].filter(Boolean).join(' · ');
    return (
        <div className="ficha-blocos retrato-selado">
            <div className="ficha-bloco">
                <h4>👤 Contratante</h4>
                <div className="ficha-grid">
                    <div className="form-span-2"><strong>Nome:</strong> {r.contratanteNome}</div>
                    <div><strong>Documento:</strong> {formatarDocumento(r.contratanteDocumento)}</div>
                    {r.contratanteRg && <div><strong>RG:</strong> {r.contratanteRg}</div>}
                    {r.contratanteEstadoCivil && <div><strong>Estado civil:</strong> {r.contratanteEstadoCivil}</div>}
                    <div><strong>E-mail:</strong> {r.contratanteEmail || '—'}</div>
                    <div><strong>Telefone:</strong> {r.contratanteTelefone ? formatarTelefone(r.contratanteTelefone) : '—'}</div>
                    {r.representanteNome && (
                        <div className="form-span-2">
                            <strong>Representante:</strong> {r.representanteNome}
                            {r.representanteCpf && ` · CPF ${formatarCpf(r.representanteCpf)}`}
                            {r.representanteRg && ` · RG ${r.representanteRg}`}
                            {r.representanteCargo && ` · ${r.representanteCargo}`}
                        </div>
                    )}
                </div>
            </div>
            <div className="ficha-bloco">
                <h4>📍 Imóvel</h4>
                <div className="ficha-grid">
                    <div className="form-span-2">
                        {descreverImovel({
                            logradouro: r.imovelLogradouro, numero: r.imovelNumero, complemento: r.imovelComplemento,
                            bairro: r.imovelBairro, cidade: r.imovelCidade, estado: r.imovelEstado,
                        })}, CEP {formatarCep(r.imovelCep)}
                    </div>
                    <div><strong>Tipo:</strong> {r.imovelTipo ?? 'Não informado'}</div>
                    {areas && <div><strong>Área:</strong> {areas}</div>}
                    <div className="form-span-2">
                        <strong>Proprietário:</strong>{' '}
                        {r.proprietarioNome
                            ? [r.proprietarioNome, r.proprietarioDocumento && formatarDocumento(r.proprietarioDocumento),
                                [r.proprietarioMeioContato, r.proprietarioContato].filter(Boolean).join(': ')].filter(Boolean).join(' · ')
                            : 'não informado'}
                    </div>
                </div>
            </div>
            <div className="ficha-bloco">
                <h4>🧩 Serviços</h4>
                {r.tiposServico.map(t => (
                    <div key={t.id} className={t.grupo ? 'retrato-tipo-filho' : 'retrato-tipo'}>
                        <strong>{t.titulo}</strong> <span className="cel-sub">{t.descricao}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

/** Texto selado como foi gravado, com os dados do cadastro no selo e o hash para conferência */
export const TextoSeladoModal: React.FC<TextoSeladoModalProps> = ({ selado, onFechar }) => {
    const { item } = selado;
    return (
        <Modal
            titulo={`${rotuloSelado(selado)}${selado.tipo === 'aditivo' ? ` — ${selado.item.titulo}` : ''}`}
            larguraMaxima="900px"
            onFechar={onFechar}
            acoes={
                <button type="button" className="vital-btn vital-btn-secondary" onClick={onFechar}>
                    Fechar
                </button>
            }
        >
            <p className="cel-sub" style={{ margin: '0 0 0.75rem' }}>
                Selado em {formatarDataBR(item.criadoEm)} por {item.criadoPor.username}
            </p>
            {item.retrato
                ? <RetratoSelado retrato={item.retrato} />
                : <p className="cel-sub">Selado antes do retrato do cadastro: só o texto abaixo guarda os dados daquele momento.</p>}
            <pre className="texto-selado">{item.texto}</pre>
            <p className="ficha-documento" style={{ marginTop: '0.75rem' }}>SHA-256: {item.hash}</p>
        </Modal>
    );
};
