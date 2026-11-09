import React from 'react';
import { DocumentoSelado, rotuloSelado } from '../../../services/contratos.service';
import { formatarDataBR, formatarDataCalendario } from '../../../utils/formatters';

interface TabelaSeladosProps {
    itens: DocumentoSelado[];
    /** Item cuja ação está em andamento: os botões dele ficam travados */
    ocupadoId?: number | null;
    onVerTexto: (selado: DocumentoSelado) => void;
    onAbrir: (caminho: string) => void;
    /** Sem o callback, a ação não aparece (sem permissão de editar) */
    onGerarPdf?: (selado: DocumentoSelado) => void;
    /** Diz se o item aceita o PDF assinado (ex.: só a última versão, com o contrato ainda sem assinatura) */
    podeAssinar?: (selado: DocumentoSelado) => boolean;
    onEnviarAssinado?: (selado: DocumentoSelado) => void;
}

const dataAssinatura = ({ tipo, item }: DocumentoSelado) =>
    tipo === 'versao' ? item.assinadaEm : item.assinadoEm;

/** Versões ou aditivos selados, com as ações de PDF e assinatura */
export const TabelaSelados: React.FC<TabelaSeladosProps> = ({
    itens, ocupadoId, onVerTexto, onAbrir, onGerarPdf, podeAssinar, onEnviarAssinado,
}) => (
    <div style={{ overflowX: 'auto' }}>
        <table className="cliente-tabela">
            <thead>
                <tr>
                    <th>Documento</th>
                    <th>Selado</th>
                    <th>PDF</th>
                    <th>Assinatura</th>
                    <th className="col-acoes">Texto</th>
                </tr>
            </thead>
            <tbody>
                {itens.map(selado => {
                    const { item } = selado;
                    const ocupado = ocupadoId === item.id;
                    const assinadoEm = dataAssinatura(selado);
                    return (
                        <tr key={`${selado.tipo}-${item.id}`}>
                            <td>
                                <div className="cel-principal">{rotuloSelado(selado)}</div>
                                {selado.tipo === 'aditivo' && <div className="cel-sub">{selado.item.titulo}</div>}
                                <div className="hash-curto" title={`SHA-256: ${item.hash}`}>#{item.hash.slice(0, 12)}</div>
                            </td>
                            <td className="cel-texto">
                                {formatarDataBR(item.criadoEm)}
                                <div className="cel-sub">por {item.criadoPor.username}</div>
                            </td>
                            <td>
                                <div className="cel-acoes">
                                    {item.documento && (
                                        <button
                                            type="button"
                                            className="vital-btn vital-btn-sm vital-btn-secondary"
                                            onClick={() => onAbrir(item.documento!.localizado)}
                                            disabled={ocupado}
                                            title={item.documento.localizado}
                                        >
                                            📄 Abrir
                                        </button>
                                    )}
                                    {onGerarPdf && (
                                        <button
                                            type="button"
                                            className={`vital-btn vital-btn-sm ${item.documento ? 'vital-btn-ghost' : 'vital-btn-primary'}`}
                                            onClick={() => onGerarPdf(selado)}
                                            disabled={ocupado}
                                        >
                                            {ocupado ? 'Gravando...' : item.documento ? 'Gerar de novo' : 'Gerar PDF'}
                                        </button>
                                    )}
                                    {!item.documento && !onGerarPdf && <span className="cel-sub">Não gerado</span>}
                                </div>
                            </td>
                            <td>
                                {item.documentoAssinado ? (
                                    <div className="cel-acoes">
                                        <span className="badge-contrato is-assinado">
                                            Assinado em {formatarDataCalendario(assinadoEm)}
                                        </span>
                                        <button
                                            type="button"
                                            className="vital-btn vital-btn-sm vital-btn-secondary"
                                            onClick={() => onAbrir(item.documentoAssinado!.localizado)}
                                            title={item.documentoAssinado.localizado}
                                        >
                                            📄 Abrir
                                        </button>
                                    </div>
                                ) : onEnviarAssinado && podeAssinar?.(selado) ? (
                                    <button
                                        type="button"
                                        className="vital-btn vital-btn-sm vital-btn-primary"
                                        onClick={() => onEnviarAssinado(selado)}
                                        disabled={ocupado}
                                    >
                                        ✍️ Enviar assinado
                                    </button>
                                ) : (
                                    <span className="cel-sub">Sem assinatura</span>
                                )}
                            </td>
                            <td className="col-acoes">
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onVerTexto(selado)}>
                                    Ver texto
                                </button>
                            </td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    </div>
);
