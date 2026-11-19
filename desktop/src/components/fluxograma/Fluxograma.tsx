import {
    Background,
    Controls,
    Handle,
    MarkerType,
    Position,
    ReactFlow,
    useNodesState,
    type Connection,
    type Edge,
    type Node,
    type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ConexaoFluxo } from '../../services/etapas.service';
import type { IFase } from '../../services/fases.service';
import { useTheme } from '../../services/theme.context';
import {
    alturaDasColunas,
    colunasDoFluxo,
    MEDIDAS,
    posicoesDosCards,
    soltarCard,
    xDaColuna,
    type CardFluxo,
} from './fluxograma.layout';

/** Texto de um card, como o formulário no próprio quadro mostra e grava */
export interface TextoCard {
    titulo: string;
    descricao: string | null;
    /** Só quando `tipos` tem mais de uma opção */
    tipoServicoId?: number;
}

/**
 * Ferramentas de edição no próprio quadro (ADR 015). Cada uma só aparece se a função vier:
 * quem usa decide pela permissão. As funções gravam na API; se lançarem erro, o formulário fica aberto com a mensagem.
 */
export interface EdicaoNoQuadro<T> {
    textoCard: (card: T) => TextoCard;
    /** Tipos de serviço que o card pode ter. Com mais de um, o formulário mostra a escolha; o primeiro é o padrão */
    tipos?: { id: number; titulo: string }[];
    renomearFase?: (faseId: number, nome: string) => Promise<void>;
    novaFase?: (nome: string) => Promise<void>;
    novoCard?: (faseId: number, texto: TextoCard) => Promise<void>;
    editarCard?: (card: T, texto: TextoCard) => Promise<void>;
    /** Pede a confirmação da exclusão: quem usa mostra a `ConfirmacaoModal` */
    excluirCard?: (card: T) => void;
}

const LIMITE_TITULO = 100;
const LIMITE_DESCRICAO = 255;
const LIMITE_FASE = 63;

/** Estado e ações do quadro, passados aos nós pelo contexto */
interface ContextoFluxo {
    renderCard: (id: number) => React.ReactNode;
    classeCard: (id: number) => string;
    editavel: boolean;
    edicao: EdicaoNoQuadro<CardFluxo> | null;
    cardPorId: (id: number) => CardFluxo | undefined;
    editandoCard: number | null;
    setEditandoCard: (id: number | null) => void;
    criandoEm: number | null;
    setCriandoEm: (faseId: number | null) => void;
    renomeando: number | null;
    setRenomeando: (faseId: number | null) => void;
}
const Contexto = createContext<ContextoFluxo | null>(null);
const useFluxo = () => useContext(Contexto) as ContextoFluxo;

/** Executa a ação do quadro e devolve a mensagem de erro, ou null se deu certo */
async function tentar(acao: () => Promise<void>): Promise<string | null> {
    try {
        await acao();
        return null;
    } catch (err) {
        return err instanceof Error ? err.message : String(err);
    }
}

interface CampoNomeProps {
    inicial: string;
    placeholder: string;
    /** Fase nova: Enter grava mesmo sem mudar o nome sugerido */
    criar?: boolean;
    onSalvar: (nome: string) => Promise<void>;
    onCancelar: () => void;
}

/** Nome de fase numa linha: Enter grava, Esc cancela, e sair do campo grava só o que mudou */
const CampoNome: React.FC<CampoNomeProps> = ({ inicial, placeholder, criar, onSalvar, onCancelar }) => {
    const [nome, setNome] = useState(inicial);
    const [erro, setErro] = useState<string | null>(null);
    const ocupado = useRef(false);

    const salvar = async (porEnter: boolean) => {
        if (ocupado.current) return;
        const limpo = nome.trim();
        if (!limpo || (limpo === inicial && !(criar && porEnter))) return onCancelar();
        ocupado.current = true;
        const falha = await tentar(() => onSalvar(limpo));
        // Deu certo: o campo fecha, e o ocupado continua para o blur da saída não gravar de novo
        if (falha) {
            ocupado.current = false;
            setErro(falha);
        }
    };

    return (
        <div className="fluxo-campo-nome nodrag nopan">
            <input
                className="vital-input sem-icone"
                value={nome}
                maxLength={LIMITE_FASE}
                placeholder={placeholder}
                aria-label={placeholder}
                autoFocus
                onFocus={e => e.target.select()}
                onChange={e => { setNome(e.target.value); setErro(null); }}
                onKeyDown={e => {
                    if (e.key === 'Enter') salvar(true);
                    if (e.key === 'Escape') {
                        ocupado.current = true; // O campo fecha sem gravar, nem pelo blur da saída
                        onCancelar();
                    }
                }}
                onBlur={() => salvar(false)}
            />
            {erro && <span className="fluxo-erro">{erro}</span>}
        </div>
    );
};

interface FormularioCardProps {
    inicial: TextoCard;
    tipos?: { id: number; titulo: string }[];
    rotuloSalvar: string;
    onSalvar: (texto: TextoCard) => Promise<void>;
    onCancelar: () => void;
    onExcluir?: () => void;
}

/** Título e descrição da etapa no próprio quadro: Enter no título ou Ctrl+Enter grava, Esc cancela */
const FormularioCard: React.FC<FormularioCardProps> = ({ inicial, tipos, rotuloSalvar, onSalvar, onCancelar, onExcluir }) => {
    const [titulo, setTitulo] = useState(inicial.titulo);
    const [descricao, setDescricao] = useState(inicial.descricao ?? '');
    const [tipoServicoId, setTipoServicoId] = useState(inicial.tipoServicoId ?? tipos?.[0]?.id);
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const escolheTipo = (tipos?.length ?? 0) > 1;

    const salvar = async () => {
        if (ocupado) return;
        if (!titulo.trim()) return setErro('Escreva o título da etapa.');
        setOcupado(true);
        const falha = await tentar(() => onSalvar({
            titulo: titulo.trim(),
            descricao: descricao.trim() || null,
            ...(escolheTipo && tipoServicoId !== undefined && { tipoServicoId }),
        }));
        setOcupado(false);
        setErro(falha);
    };

    const teclas = (e: React.KeyboardEvent, enterGrava: boolean) => {
        if (e.key === 'Escape') onCancelar();
        if (e.key === 'Enter' && (enterGrava || e.ctrlKey)) {
            e.preventDefault();
            salvar();
        }
    };

    return (
        <div className="fluxo-form-card nodrag nopan nowheel" onClick={e => e.stopPropagation()}>
            <input
                className="vital-input sem-icone"
                value={titulo}
                maxLength={LIMITE_TITULO}
                placeholder="Título da etapa"
                aria-label="Título da etapa"
                autoFocus
                readOnly={ocupado}
                onChange={e => setTitulo(e.target.value)}
                onKeyDown={e => teclas(e, true)}
            />
            <textarea
                className="vital-input sem-icone"
                rows={2}
                value={descricao}
                maxLength={LIMITE_DESCRICAO}
                placeholder="Descreva a etapa (opcional)"
                aria-label="Descrição da etapa"
                readOnly={ocupado}
                onChange={e => setDescricao(e.target.value)}
                onKeyDown={e => teclas(e, false)}
            />
            {escolheTipo && (
                <select
                    className="vital-input sem-icone"
                    value={tipoServicoId ?? ''}
                    aria-label="Tipo de serviço da etapa"
                    disabled={ocupado}
                    onChange={e => setTipoServicoId(Number(e.target.value))}
                    onKeyDown={e => e.key === 'Escape' && onCancelar()}
                >
                    {tipos?.map(t => <option key={t.id} value={t.id}>{t.titulo}</option>)}
                </select>
            )}
            {erro && <span className="fluxo-erro">{erro}</span>}
            <div className="fluxo-form-acoes">
                {onExcluir && (
                    <button type="button" className="vital-btn vital-btn-sm vital-btn-danger-soft" onClick={onExcluir} disabled={ocupado}
                        title="Desativar a etapa" aria-label="Desativar a etapa">
                        🗑
                    </button>
                )}
                <span className="fluxo-form-espaco" />
                <button type="button" className="vital-btn vital-btn-sm vital-btn-ghost" onClick={onCancelar} disabled={ocupado}>Cancelar</button>
                <button type="button" className="vital-btn vital-btn-sm vital-btn-primary" onClick={salvar} disabled={ocupado}>
                    {ocupado ? 'Salvando...' : rotuloSalvar}
                </button>
            </div>
        </div>
    );
};

type DadosColuna = { faseId: number | null; nome: string; cards: number };

const NoColuna: React.FC<NodeProps<Node<DadosColuna>>> = ({ data }) => {
    const { edicao, renomeando, setRenomeando, criandoEm, setCriandoEm } = useFluxo();
    // Cada card gravado limpa o formulário, que fica aberto para o próximo
    const [rodada, setRodada] = useState(0);
    const { faseId, nome, cards } = data;
    const renomear = faseId !== null ? edicao?.renomearFase : undefined;
    const novoCard = faseId !== null ? edicao?.novoCard : undefined;
    // Lugar do próximo card: logo abaixo do último da coluna
    const topoDaVaga = MEDIDAS.alturaCabecalho + cards * (MEDIDAS.alturaCard + MEDIDAS.espacoCards);

    return (
        <>
            {renomear && renomeando === faseId ? (
                <div className="fluxo-coluna-titulo is-editando">
                    <CampoNome
                        inicial={nome}
                        placeholder="Nome da fase"
                        onSalvar={async novo => { await renomear(faseId as number, novo); setRenomeando(null); }}
                        onCancelar={() => setRenomeando(null)}
                    />
                </div>
            ) : (
                <div className="fluxo-coluna-titulo" onDoubleClick={() => renomear && setRenomeando(faseId)}>
                    <span className="fluxo-coluna-nome">{nome}</span>
                    {renomear && (
                        <button type="button" className="fluxo-coluna-editar nodrag nopan" onClick={() => setRenomeando(faseId)}
                            title="Renomear a fase. O nome muda em todos os tipos de serviço e projetos" aria-label={`Renomear a fase ${nome}`}>
                            ✎
                        </button>
                    )}
                </div>
            )}
            {novoCard && (
                <div className="fluxo-vaga" style={{ top: topoDaVaga, left: MEDIDAS.margemCard, width: MEDIDAS.larguraColuna - 2 * MEDIDAS.margemCard }}>
                    {criandoEm === faseId ? (
                        <FormularioCard
                            key={rodada}
                            inicial={{ titulo: '', descricao: null }}
                            tipos={edicao?.tipos}
                            rotuloSalvar="Adicionar"
                            onSalvar={async texto => { await novoCard(faseId as number, texto); setRodada(r => r + 1); }}
                            onCancelar={() => setCriandoEm(null)}
                        />
                    ) : (
                        <button type="button" className="fluxo-vaga-botao nodrag nopan" onClick={() => setCriandoEm(faseId)}>+ Etapa</button>
                    )}
                </div>
            )}
        </>
    );
};

const NoNovaFase: React.FC<NodeProps<Node<{ sugestao: string }>>> = ({ data }) => {
    const { edicao } = useFluxo();
    const [criando, setCriando] = useState(false);
    const novaFase = edicao?.novaFase;
    if (!novaFase) return null;
    return (
        <div className="fluxo-nova-fase">
            {criando ? (
                <CampoNome
                    inicial={data.sugestao}
                    placeholder="Nome da nova fase"
                    criar
                    onSalvar={async nome => { await novaFase(nome); setCriando(false); }}
                    onCancelar={() => setCriando(false)}
                />
            ) : (
                <button type="button" className="fluxo-vaga-botao nodrag nopan" onClick={() => setCriando(true)}
                    title="Nova coluna no catálogo de fases, para todos os tipos de serviço">
                    + Nova fase
                </button>
            )}
        </div>
    );
};

const NoCard: React.FC<NodeProps<Node<{ id: number }>>> = ({ data }) => {
    const { renderCard, classeCard, editavel, edicao, cardPorId, editandoCard, setEditandoCard } = useFluxo();
    const card = cardPorId(data.id);
    const editar = edicao?.editarCard;
    const excluir = edicao?.excluirCard;
    const editando = Boolean(card && editar && editandoCard === data.id);
    return (
        <div className={`fluxo-card ${classeCard(data.id)}${editando ? ' is-editando' : ''}`}>
            <Handle type="target" position={Position.Left} isConnectable={editavel} className="fluxo-ponto" />
            {editando && card && edicao && editar ? (
                <FormularioCard
                    inicial={edicao.textoCard(card)}
                    tipos={edicao.tipos}
                    rotuloSalvar="Salvar"
                    onSalvar={async texto => { await editar(card, texto); setEditandoCard(null); }}
                    onCancelar={() => setEditandoCard(null)}
                    onExcluir={excluir ? () => { setEditandoCard(null); excluir(card); } : undefined}
                />
            ) : renderCard(data.id)}
            <Handle type="source" position={Position.Right} isConnectable={editavel} className="fluxo-ponto" />
        </div>
    );
};

const TIPOS_DE_NO = { coluna: NoColuna, card: NoCard, novaFase: NoNovaFase };

interface FluxogramaProps<T extends CardFluxo> {
    fases: IFase[];
    cards: T[];
    conexoes: ConexaoFluxo[];
    /** Arrastar cards, ligar e apagar setas. Sem ele, só leitura */
    editavel: boolean;
    renderCard: (card: T) => React.ReactNode;
    /** Classe extra do card, como `is-concluido` */
    classeCard?: (card: T) => string;
    /** Mudança de posição ou de setas. Quem usa decide quando gravar */
    onMudar?: (cards: T[], conexoes: ConexaoFluxo[]) => void;
    /** Clique no card, quando ele não é editado no próprio quadro */
    onAbrirCard?: (card: T) => void;
    /** Ferramentas para criar e editar fases e cards no próprio quadro */
    edicao?: EdicaoNoQuadro<T>;
    /** Todas as fases ativas do catálogo viram colunas, mesmo vazias. Padrão: só no modo de edição */
    todasAsFases?: boolean;
    altura?: number;
}

const chaveDaSeta = (c: ConexaoFluxo) => `${c.origemId}-${c.destinoId}`;

/** "Fase N" com o primeiro N que ainda não é nome de fase */
function sugestaoDeFase(fases: IFase[]): string {
    const nomes = new Set(fases.map(f => f.nome.toLowerCase()));
    let numero = fases.filter(f => f.ativo).length + 1;
    while (nomes.has(`fase ${numero}`)) numero++;
    return `Fase ${numero}`;
}

/**
 * Fluxograma de etapas (ADRs 013 e 015): as fases são as colunas, e cada card fica na coluna da fase dele,
 * na ordem dentro da coluna. No modo de edição, o card solto encaixa na coluna e na posição mais próximas,
 * e as ferramentas de `edicao` criam e editam fases e cards no próprio quadro.
 */
export function Fluxograma<T extends CardFluxo>({
    fases, cards, conexoes, editavel, renderCard, classeCard, onMudar, onAbrirCard, edicao, todasAsFases, altura = 520,
}: FluxogramaProps<T>) {
    const { resolvedTheme } = useTheme();
    const [editandoCard, setEditandoCard] = useState<number | null>(null);
    const [criandoEm, setCriandoEm] = useState<number | null>(null);
    const [renomeando, setRenomeando] = useState<number | null>(null);
    const mostrarTodas = todasAsFases ?? (editavel || Boolean(edicao));
    const temNovaFase = Boolean(edicao?.novaFase);
    const colunas = useMemo(() => colunasDoFluxo(fases, cards, mostrarTodas), [fases, cards, mostrarTodas]);

    const nosCalculados = useMemo<Node[]>(() => {
        const alturaColuna = alturaDasColunas(cards, colunas);
        const posicoes = posicoesDosCards(cards, colunas);
        const nosColunas: Node[] = colunas.map((coluna, indice) => ({
            id: `coluna-${coluna.id ?? 'sem-fase'}`,
            type: 'coluna',
            position: { x: xDaColuna(indice), y: 0 },
            data: { faseId: coluna.id, nome: coluna.nome, cards: cards.filter(c => c.faseId === coluna.id).length },
            draggable: false,
            selectable: false,
            deletable: false,
            connectable: false,
            zIndex: -1,
            className: 'fluxo-coluna',
            style: { width: MEDIDAS.larguraColuna, height: alturaColuna },
        }));
        const nosCards: Node[] = cards.map(card => {
            const emEdicao = editandoCard === card.id;
            return {
                id: String(card.id),
                type: 'card',
                position: posicoes.get(card.id) ?? { x: 0, y: 0 },
                data: { id: card.id },
                // O card em edição não se arrasta, cresce com o formulário e fica por cima dos vizinhos
                draggable: editavel && !emEdicao,
                deletable: false,
                zIndex: emEdicao ? 10 : 0,
                style: { width: MEDIDAS.larguraColuna - 2 * MEDIDAS.margemCard, ...(!emEdicao && { height: MEDIDAS.alturaCard }) },
            };
        });
        const nosExtras: Node[] = temNovaFase ? [{
            id: 'nova-fase',
            type: 'novaFase',
            position: { x: xDaColuna(colunas.length), y: 0 },
            data: { sugestao: sugestaoDeFase(fases) },
            draggable: false,
            selectable: false,
            deletable: false,
            connectable: false,
            style: { width: MEDIDAS.larguraColuna },
        }] : [];
        return [...nosColunas, ...nosCards, ...nosExtras];
    }, [fases, cards, colunas, editavel, editandoCard, temNovaFase]);

    // Os nós seguem o estado do React Flow durante o arrasto e voltam ao calculado a cada mudança
    const [nos, setNos, aoMudarNos] = useNodesState(nosCalculados);
    useEffect(() => setNos(nosCalculados), [nosCalculados, setNos]);

    const setas = useMemo<Edge[]>(() => conexoes.map(c => ({
        id: chaveDaSeta(c),
        source: String(c.origemId),
        target: String(c.destinoId),
        type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed },
        deletable: editavel,
        className: 'fluxo-seta',
    })), [conexoes, editavel]);

    const porId = useMemo(() => new Map(cards.map(c => [c.id, c])), [cards]);
    const contexto = useMemo<ContextoFluxo>(() => ({
        renderCard: id => {
            const card = porId.get(id);
            return card ? renderCard(card) : null;
        },
        classeCard: id => {
            const card = porId.get(id);
            return card && classeCard ? classeCard(card) : '';
        },
        editavel,
        edicao: (edicao as EdicaoNoQuadro<CardFluxo> | undefined) ?? null,
        cardPorId: id => porId.get(id),
        editandoCard,
        setEditandoCard,
        criandoEm,
        setCriandoEm,
        renomeando,
        setRenomeando,
    }), [porId, renderCard, classeCard, editavel, edicao, editandoCard, criandoEm, renomeando]);

    const soltar = (_: unknown, no: Node) => {
        if (no.type !== 'card') return;
        const novos = soltarCard(cards, colunas, Number(no.id), no.position.x, no.position.y);
        if (novos) onMudar?.(novos, conexoes);
        else setNos(nosCalculados); // Caiu fora de uma coluna válida: volta ao lugar
    };

    const ligar = (ligacao: Connection) => {
        const nova = { origemId: Number(ligacao.source), destinoId: Number(ligacao.target) };
        if (nova.origemId === nova.destinoId || conexoes.some(c => chaveDaSeta(c) === chaveDaSeta(nova))) return;
        onMudar?.(cards, [...conexoes, nova]);
    };

    const apagarSetas = (apagadas: Edge[]) => {
        const ids = new Set(apagadas.map(s => s.id));
        onMudar?.(cards, conexoes.filter(c => !ids.has(chaveDaSeta(c))));
    };

    const clicarNo = (no: Node) => {
        if (no.type !== 'card') return;
        const card = porId.get(Number(no.id));
        if (!card) return;
        if (edicao?.editarCard) setEditandoCard(card.id);
        else onAbrirCard?.(card);
    };

    return (
        <Contexto.Provider value={contexto}>
            <div className="fluxograma" style={{ height: altura }}>
                <ReactFlow
                    nodes={nos}
                    edges={setas}
                    nodeTypes={TIPOS_DE_NO}
                    onNodesChange={aoMudarNos}
                    onNodeDragStop={soltar}
                    onConnect={ligar}
                    onEdgesDelete={apagarSetas}
                    onNodeClick={(_, no) => clicarNo(no)}
                    nodesDraggable={editavel}
                    nodesConnectable={editavel}
                    elementsSelectable={editavel}
                    deleteKeyCode={editavel ? ['Delete', 'Backspace'] : null}
                    colorMode={resolvedTheme}
                    fitView
                    fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
                    minZoom={0.3}
                    maxZoom={1.5}
                >
                    <Background gap={24} size={1} />
                    <Controls showInteractive={false} />
                </ReactFlow>
            </div>
        </Contexto.Provider>
    );
}
