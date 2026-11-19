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
import React, { createContext, useContext, useEffect, useMemo } from 'react';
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

/** Conteúdo e estado de cada card, passados aos nós pelo contexto */
interface ContextoFluxo {
    renderCard: (id: number) => React.ReactNode;
    classeCard: (id: number) => string;
    editavel: boolean;
}
const Contexto = createContext<ContextoFluxo>({ renderCard: () => null, classeCard: () => '', editavel: false });

const NoColuna: React.FC<NodeProps<Node<{ nome: string }>>> = ({ data }) => (
    <div className="fluxo-coluna-titulo">{data.nome}</div>
);

const NoCard: React.FC<NodeProps<Node<{ id: number }>>> = ({ data }) => {
    const { renderCard, classeCard, editavel } = useContext(Contexto);
    return (
        <div className={`fluxo-card ${classeCard(data.id)}`}>
            <Handle type="target" position={Position.Left} isConnectable={editavel} className="fluxo-ponto" />
            {renderCard(data.id)}
            <Handle type="source" position={Position.Right} isConnectable={editavel} className="fluxo-ponto" />
        </div>
    );
};

const TIPOS_DE_NO = { coluna: NoColuna, card: NoCard };

interface FluxogramaProps<T extends CardFluxo> {
    fases: IFase[];
    cards: T[];
    conexoes: ConexaoFluxo[];
    /** Arrastar cards, ligar e apagar setas. Sem ele, só leitura */
    editavel: boolean;
    renderCard: (card: T) => React.ReactNode;
    /** Classe extra do card, como `is-concluido` */
    classeCard?: (card: T) => string;
    /** Mudança local de posição ou de setas. Quem usa decide quando gravar */
    onMudar?: (cards: T[], conexoes: ConexaoFluxo[]) => void;
    onAbrirCard?: (card: T) => void;
    altura?: number;
}

const chaveDaSeta = (c: ConexaoFluxo) => `${c.origemId}-${c.destinoId}`;

/**
 * Fluxograma de etapas (ADR 013): as fases são as colunas, e cada card fica na coluna da fase dele,
 * na ordem dentro da coluna. No modo de edição, o card solto encaixa na coluna e na posição mais próximas.
 */
export function Fluxograma<T extends CardFluxo>({
    fases, cards, conexoes, editavel, renderCard, classeCard, onMudar, onAbrirCard, altura = 520,
}: FluxogramaProps<T>) {
    const { resolvedTheme } = useTheme();
    const colunas = useMemo(() => colunasDoFluxo(fases, cards, editavel), [fases, cards, editavel]);

    const nosCalculados = useMemo<Node[]>(() => {
        const alturaColuna = alturaDasColunas(cards, colunas);
        const posicoes = posicoesDosCards(cards, colunas);
        const nosColunas: Node[] = colunas.map((coluna, indice) => ({
            id: `coluna-${coluna.id ?? 'sem-fase'}`,
            type: 'coluna',
            position: { x: xDaColuna(indice), y: 0 },
            data: { nome: coluna.nome },
            draggable: false,
            selectable: false,
            deletable: false,
            connectable: false,
            zIndex: -1,
            className: 'fluxo-coluna',
            style: { width: MEDIDAS.larguraColuna, height: alturaColuna },
        }));
        const nosCards: Node[] = cards.map(card => ({
            id: String(card.id),
            type: 'card',
            position: posicoes.get(card.id) ?? { x: 0, y: 0 },
            data: { id: card.id },
            draggable: editavel,
            deletable: false,
            style: { width: MEDIDAS.larguraColuna - 2 * MEDIDAS.margemCard, height: MEDIDAS.alturaCard },
        }));
        return [...nosColunas, ...nosCards];
    }, [cards, colunas, editavel]);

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
        renderCard: id => (porId.get(id) ? renderCard(porId.get(id) as T) : null),
        classeCard: id => (porId.get(id) && classeCard ? classeCard(porId.get(id) as T) : ''),
        editavel,
    }), [porId, renderCard, classeCard, editavel]);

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
                    onNodeClick={(_, no) => no.type === 'card' && porId.has(Number(no.id)) && onAbrirCard?.(porId.get(Number(no.id)) as T)}
                    nodesDraggable={editavel}
                    nodesConnectable={editavel}
                    elementsSelectable={editavel}
                    deleteKeyCode={editavel ? ['Delete', 'Backspace'] : null}
                    colorMode={resolvedTheme}
                    fitView
                    fitViewOptions={{ padding: 0.15 }}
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
