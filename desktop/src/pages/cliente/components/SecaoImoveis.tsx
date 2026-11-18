import React from 'react';
import { SecaoCard } from '../../../components/ui/form/SecaoCard';
import { formatarArea } from '../../../services/imoveis.service';
import { descreverImovelNoCliente, type ImovelNoCliente } from '../../imovel/imovel.salvar';

interface SecaoImoveisProps {
    imoveis: ImovelNoCliente[];
    onAdicionar: () => void;
    onEditar: (chave: string) => void;
    onRemover: (chave: string) => void;
}

/** O que acontece com o cartão ao salvar o cliente */
function selo(item: ImovelNoCliente) {
    if (!item.id) return 'novo';
    if (item.vincular) return 'a vincular';
    if (item.form) return 'alterações a salvar';
    return null;
}

/** Imóveis do cliente (ADR 011): vários por cliente, e um imóvel pode ser de mais de um cliente */
export const SecaoImoveis: React.FC<SecaoImoveisProps> = ({ imoveis, onAdicionar, onEditar, onRemover }) => (
    <SecaoCard
        titulo="📍 Imóveis do Cliente"
        descricao="Os imóveis são gravados ao salvar o cliente. Um imóvel já cadastrado no mesmo CEP pode ser vinculado em vez de duplicado."
        acao={
            <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={onAdicionar}>
                + Adicionar Imóvel
            </button>
        }
    >
        {imoveis.length === 0 ? (
            <p className="cel-sub">Nenhum imóvel vinculado.</p>
        ) : (
            <div className="imoveis-lista">
                {imoveis.map(item => {
                    const estado = selo(item);
                    const { imovel } = item;
                    const detalhes = imovel && !item.form
                        ? [imovel.tipo?.nome ?? 'Tipo não informado', formatarArea(imovel.areaTotal)].filter(Boolean).join(' · ')
                        : '';
                    return (
                        <div key={item.chave} className="imovel-cartao">
                            <div>
                                <div className="cel-texto">
                                    {descreverImovelNoCliente(item)}
                                    {estado && <span className="imovel-selo">{estado}</span>}
                                </div>
                                {detalhes && <div className="cel-sub">{detalhes}</div>}
                                {item.documentos.length > 0 && <div className="cel-sub">📎 {item.documentos.length} anexo(s) a arquivar</div>}
                            </div>
                            <div className="imovel-cartao-acoes">
                                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={() => onEditar(item.chave)}>
                                    ✏️ Editar
                                </button>
                                <button
                                    type="button"
                                    className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                    onClick={() => onRemover(item.chave)}
                                    title={item.id ? 'Desvincular o imóvel deste cliente. Ele continua cadastrado' : 'Remover'}
                                >
                                    ✕ {item.id && !item.vincular ? 'Desvincular' : 'Remover'}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        )}
    </SecaoCard>
);
