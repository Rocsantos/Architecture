import React, { useEffect, useState } from 'react';
import type { EnderecoBriefing, ItemChecklist, ValorResposta } from '../../../services/briefings.service';
import { ITipoServicoResumo, tiposServicoListar } from '../../../services/catalogos.service';
import { imovelBuscarTipos, type ITipoImovel } from '../../../services/imoveis.service';
import { somenteDigitos } from '../../../utils/formatters';
import { useBuscaCep } from '../../cliente/hooks/useBuscaCep';
import { ChecklistTiposServico } from '../../contrato/components/ChecklistTiposServico';
import { alternarFilho, alternarPai, montarArvoreTipos } from '../../contrato/contrato.arvore';
import {
    adicionarRepeticao,
    CampoDoFormulario,
    chaveDaResposta,
    ENDERECO_VAZIO,
    itensDoChecklist,
    removerRepeticao,
    repeticoesDe,
    RespostasNaTela,
} from '../briefing.respostas';

interface FormularioBriefingProps {
    campos: CampoDoFormulario[];
    respostas: RespostasNaTela;
    onMudar: (respostas: RespostasNaTela) => void;
    desabilitado?: boolean;
}

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

interface Catalogos {
    tiposImovel: ITipoImovel[];
    tiposServico: ITipoServicoResumo[];
}

interface CampoRespostaProps {
    campo: CampoDoFormulario;
    valor: ValorResposta | undefined;
    onMudar: (valor: ValorResposta) => void;
    catalogos: Catalogos;
    desabilitado?: boolean;
}

/** Endereço do imóvel, com o CEP buscado no ViaCEP como no cadastro de imóvel */
const CampoEndereco: React.FC<{ valor: EnderecoBriefing; onMudar: (valor: EnderecoBriefing) => void; desabilitado?: boolean }> = ({
    valor, onMudar, desabilitado,
}) => {
    const [erroCep, setErroCep] = useState<string | null>(null);
    const { buscandoCep, buscarCep } = useBuscaCep(
        e => { setErroCep(null); onMudar({ ...valor, logradouro: e.logradouro, bairro: e.bairro, cidade: e.cidade, estado: e.estado ?? valor.estado }); },
        setErroCep,
    );
    const parte = (nome: keyof EnderecoBriefing, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <div className="form-group">
            <label className="form-label">{rotulo}</label>
            <input className="vital-input sem-icone" value={valor[nome] ?? ''} disabled={desabilitado}
                onChange={e => onMudar({ ...valor, [nome]: e.target.value })} {...extra} />
        </div>
    );
    return (
        <div className="form-grid briefing-endereco">
            <div className="form-group">
                <label className="form-label">CEP{buscandoCep && ' (buscando...)'}</label>
                <input
                    className="vital-input sem-icone"
                    value={valor.cep}
                    maxLength={9}
                    placeholder="00000-000"
                    disabled={desabilitado}
                    onChange={e => {
                        onMudar({ ...valor, cep: e.target.value });
                        if (somenteDigitos(e.target.value).length === 8) buscarCep(e.target.value);
                    }}
                />
                {erroCep && <span className="fluxo-erro">{erroCep}</span>}
            </div>
            <div className="form-group">
                <label className="form-label">UF</label>
                <select className="vital-input sem-icone" value={valor.estado} disabled={desabilitado} onChange={e => onMudar({ ...valor, estado: e.target.value })}>
                    <option value="">—</option>
                    {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                </select>
            </div>
            {parte('cidade', 'Cidade', { maxLength: 255 })}
            {parte('bairro', 'Bairro', { maxLength: 255 })}
            {parte('logradouro', 'Logradouro', { maxLength: 255 })}
            {parte('numero', 'Número', { maxLength: 10 })}
            {parte('complemento', 'Complemento', { maxLength: 255 })}
        </div>
    );
};

/** Checklist com as opções do campo e, se pedido, a quantidade de cada opção marcada */
const CampoChecklist: React.FC<{ campo: CampoDoFormulario; itens: ItemChecklist[]; onMudar: (itens: ItemChecklist[]) => void; desabilitado?: boolean }> = ({
    campo, itens, onMudar, desabilitado,
}) => {
    const marcado = (opcao: string) => itens.find(i => i.opcao === opcao);
    const alternar = (opcao: string) => onMudar(marcado(opcao)
        ? itens.filter(i => i.opcao !== opcao)
        : [...itens, campo.comQuantidade ? { opcao, quantidade: 1 } : { opcao }]);
    const quantidade = (opcao: string, valor: number) =>
        onMudar(itens.map(i => (i.opcao === opcao ? { ...i, quantidade: Math.max(1, Math.round(valor) || 1) } : i)));
    return (
        <div className="briefing-checklist">
            {campo.opcoes.map(opcao => {
                const item = marcado(opcao);
                return (
                    <div key={opcao} className={`briefing-checklist-item${item ? ' is-marcado' : ''}`}>
                        <label className="checkbox-label">
                            <input type="checkbox" checked={Boolean(item)} disabled={desabilitado} onChange={() => alternar(opcao)} />
                            {opcao}
                        </label>
                        {campo.comQuantidade && item && (
                            <input
                                type="number"
                                min={1}
                                className="vital-input sem-icone briefing-quantidade"
                                value={item.quantidade ?? 1}
                                disabled={desabilitado}
                                onChange={e => quantidade(opcao, Number(e.target.value))}
                                aria-label={`Quantidade de ${opcao}`}
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
};

/** Entrada da resposta conforme o tipo do campo (ADR 016) */
const CampoResposta: React.FC<CampoRespostaProps> = ({ campo, valor, onMudar, catalogos, desabilitado }) => {
    const numero = (texto: string) => onMudar(texto === '' ? null : Number(texto));
    switch (campo.tipo) {
        case 'TEXTO_CURTO':
            return <input className="vital-input sem-icone" maxLength={255} value={(valor as string) ?? ''} disabled={desabilitado} onChange={e => onMudar(e.target.value)} />;
        case 'TEXTO_LONGO':
            return <textarea className="vital-input sem-icone campo-textarea" rows={4} maxLength={5000} value={(valor as string) ?? ''} disabled={desabilitado} onChange={e => onMudar(e.target.value)} />;
        case 'NUMERO':
            return <input type="number" step="any" className="vital-input sem-icone briefing-numero" value={valor === null || valor === undefined ? '' : String(valor)} disabled={desabilitado} onChange={e => numero(e.target.value)} />;
        case 'AREA_TOTAL':
        case 'AREA_UTIL':
            return (
                <div className="briefing-com-unidade">
                    <input type="number" step="0.01" min={0} className="vital-input sem-icone briefing-numero" value={valor === null || valor === undefined ? '' : String(valor)} disabled={desabilitado} onChange={e => numero(e.target.value)} />
                    <span className="cel-sub">m²</span>
                </div>
            );
        case 'DATA':
            return <input type="date" className="vital-input sem-icone briefing-numero" value={(valor as string) ?? ''} disabled={desabilitado} onChange={e => onMudar(e.target.value || null)} />;
        case 'SIM_NAO':
            return (
                <div className="briefing-sim-nao" role="radiogroup" aria-label={campo.rotulo}>
                    {[['Sim', true], ['Não', false]].map(([rotulo, opcao]) => (
                        <button key={String(rotulo)} type="button" disabled={desabilitado} aria-pressed={valor === opcao}
                            className={`vital-btn vital-btn-sm ${valor === opcao ? 'vital-btn-primary' : 'vital-btn-ghost'}`}
                            onClick={() => onMudar(valor === opcao ? null : (opcao as boolean))}>
                            {rotulo}
                        </button>
                    ))}
                </div>
            );
        case 'SELECAO':
            return (
                <select className="vital-input sem-icone" value={(valor as string) ?? ''} disabled={desabilitado} onChange={e => onMudar(e.target.value || null)}>
                    <option value="">Selecione...</option>
                    {campo.opcoes.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
            );
        case 'CHECKLIST':
            return <CampoChecklist campo={campo} itens={itensDoChecklist(valor)} onMudar={onMudar} desabilitado={desabilitado} />;
        case 'ENDERECO_IMOVEL':
            return <CampoEndereco valor={{ ...ENDERECO_VAZIO, ...(valor as EnderecoBriefing | null) }} onMudar={onMudar} desabilitado={desabilitado} />;
        case 'TIPO_IMOVEL':
            return (
                <select className="vital-input sem-icone" value={valor === null || valor === undefined ? '' : String(valor)} disabled={desabilitado}
                    onChange={e => onMudar(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Selecione...</option>
                    {catalogos.tiposImovel.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                </select>
            );
        case 'TIPOS_SERVICO': {
            const arvore = montarArvoreTipos(catalogos.tiposServico);
            const marcados = Array.isArray(valor) ? (valor as number[]) : [];
            return (
                <ChecklistTiposServico
                    arvore={arvore}
                    marcados={marcados}
                    desabilitado={desabilitado}
                    onAlternarPai={no => onMudar(alternarPai(marcados, no, arvore))}
                    onAlternarFilho={id => onMudar(alternarFilho(marcados, id))}
                />
            );
        }
        default:
            return null;
    }
};

/** Pergunta com o rótulo, a ajuda e a entrada da resposta */
const Pergunta: React.FC<CampoRespostaProps> = props => (
    <div className={`briefing-pergunta briefing-pergunta-${props.campo.tipo.toLowerCase()}`}>
        <label className="form-label">{props.campo.rotulo}{props.campo.obrigatorio && ' *'}</label>
        <CampoResposta {...props} />
        {props.campo.ajuda && <span className="cel-sub">{props.campo.ajuda}</span>}
    </div>
);

/**
 * Formulário do briefing na ordem do modelo (ADR 016): títulos de seção, perguntas e grupos repetíveis
 * com o botão de adicionar. Usado no preenchimento e na pré-visualização do modelo.
 */
export const FormularioBriefing: React.FC<FormularioBriefingProps> = ({ campos, respostas, onMudar, desabilitado }) => {
    const [catalogos, setCatalogos] = useState<Catalogos>({ tiposImovel: [], tiposServico: [] });

    useEffect(() => {
        Promise.all([imovelBuscarTipos().catch(() => []), tiposServicoListar().catch(() => [])])
            .then(([tiposImovel, tiposServico]) => setCatalogos({ tiposImovel, tiposServico }));
    }, []);

    const mudar = (campoId: number | string, instancia: number, valor: ValorResposta) =>
        onMudar({ ...respostas, [chaveDaResposta(campoId, instancia)]: valor });

    const pergunta = (campo: CampoDoFormulario, instancia: number) => (
        <Pergunta
            key={chaveDaResposta(campo.id, instancia)}
            campo={campo}
            valor={respostas[chaveDaResposta(campo.id, instancia)]}
            onMudar={valor => mudar(campo.id, instancia, valor)}
            catalogos={catalogos}
            desabilitado={desabilitado}
        />
    );

    return (
        <div className="briefing-formulario">
            {campos.map(campo => {
                if (campo.tipo === 'TITULO') {
                    return <h3 key={campo.id} className="briefing-secao">{campo.rotulo}</h3>;
                }
                if (campo.tipo !== 'GRUPO') return pergunta(campo, 0);
                const total = repeticoesDe(campo, respostas);
                return (
                    <div key={campo.id} className="briefing-grupo">
                        <div className="briefing-grupo-cabecalho">
                            <strong>{campo.rotulo}{campo.obrigatorio && ' *'}</strong>
                            <span className="cel-sub">{total} {total === 1 ? 'item' : 'itens'}</span>
                        </div>
                        {campo.ajuda && <span className="cel-sub">{campo.ajuda}</span>}
                        {Array.from({ length: total }, (_, i) => i + 1).map(instancia => (
                            <div key={instancia} className="briefing-repeticao">
                                <div className="briefing-repeticao-cabecalho">
                                    <strong>{campo.rotulo} {instancia}</strong>
                                    {!desabilitado && (
                                        <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft"
                                            onClick={() => onMudar(removerRepeticao(campo, instancia, respostas))}
                                            aria-label={`Remover ${campo.rotulo} ${instancia}`}>
                                            Remover
                                        </button>
                                    )}
                                </div>
                                {campo.filhos.map(filho => (filho.tipo === 'TITULO'
                                    ? <h4 key={filho.id} className="briefing-secao">{filho.rotulo}</h4>
                                    : pergunta(filho, instancia)))}
                            </div>
                        ))}
                        {!desabilitado && (
                            <button type="button" className="vital-btn vital-btn-sm vital-btn-secondary" onClick={() => onMudar(adicionarRepeticao(campo, respostas))}>
                                + Adicionar {campo.rotulo.toLowerCase()}
                            </button>
                        )}
                    </div>
                );
            })}
        </div>
    );
};
