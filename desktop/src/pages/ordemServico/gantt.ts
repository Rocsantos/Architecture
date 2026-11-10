import type { OrdemServicoResponse } from '../../services/ordensServico.service';
import { diasEntre, hojeInputDate, paraInputDate, somarDias } from '../../utils/formatters';

// Cálculos do Gantt próprio (ADR 009). Datas sempre em yyyy-mm-dd (UTC), como as colunas DATE do banco.

export type EscalaGantt = 'dia' | 'semana' | 'mes';

export const ESCALAS: { chave: EscalaGantt; rotulo: string }[] = [
    { chave: 'dia', rotulo: 'Dias' },
    { chave: 'semana', rotulo: 'Semanas' },
    { chave: 'mes', rotulo: 'Meses' },
];

export const PX_POR_DIA: Record<EscalaGantt, number> = { dia: 32, semana: 12, mes: 4 };

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Faixa da barra: início → prazo. Sem início, a OS vira um marco no dia do prazo */
export interface FaixaOs {
    inicio: string;
    fim: string;
    marco: boolean;
}

export function faixaDaOs(os: Pick<OrdemServicoResponse, 'dataInicio' | 'dataPrazo'>): FaixaOs {
    const fim = paraInputDate(os.dataPrazo);
    return os.dataInicio ? { inicio: paraInputDate(os.dataInicio), fim, marco: false } : { inicio: fim, fim, marco: true };
}

/** Período do gráfico: o informado, ou do menor início ao maior prazo com 3 dias de folga. No mínimo duas semanas */
export function periodoDoGantt(ordens: OrdemServicoResponse[], de?: string, ate?: string): { inicio: string; fim: string } {
    const faixas = ordens.map(faixaDaOs);
    const hoje = hojeInputDate();
    const menor = faixas.reduce((m, f) => (f.inicio < m ? f.inicio : m), faixas[0]?.inicio ?? hoje);
    const maior = faixas.reduce((m, f) => (f.fim > m ? f.fim : m), faixas[0]?.fim ?? hoje);
    const inicio = de || somarDias(menor, -3);
    let fim = ate || somarDias(maior, 3);
    if (fim < inicio || diasEntre(inicio, fim) < 13) fim = somarDias(inicio, 13);
    return { inicio, fim };
}

export const escalaSugerida = (dias: number): EscalaGantt => (dias <= 45 ? 'dia' : dias <= 200 ? 'semana' : 'mes');

/** Primeira coluna da escala: segunda-feira (dias e semanas) ou dia 1 (meses) */
export function alinharInicio(data: string, escala: EscalaGantt): string {
    if (escala === 'mes') return `${data.slice(0, 8)}01`;
    const diaDaSemana = new Date(`${data}T00:00:00Z`).getUTCDay();
    return somarDias(data, -((diaDaSemana + 6) % 7));
}

export interface MarcaGantt {
    esquerda: number;
    largura: number;
    rotulo: string;
    /** Fim de semana, na escala de dias */
    destaque?: boolean;
}

/** Faixas de mês do cabeçalho */
export function marcasDeMes(inicio: string, totalDias: number, px: number): MarcaGantt[] {
    const marcas: MarcaGantt[] = [];
    for (let d = 0; d < totalDias;) {
        const data = somarDias(inicio, d);
        const ano = Number(data.slice(0, 4));
        const mes = Number(data.slice(5, 7));
        const proximoMes = mes === 12 ? `${ano + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, '0')}-01`;
        const dias = Math.min(diasEntre(data, proximoMes), totalDias - d);
        marcas.push({ esquerda: d * px, largura: dias * px, rotulo: `${MESES[mes - 1]} ${ano}` });
        d += dias;
    }
    return marcas;
}

/** Segunda linha do cabeçalho: cada dia, ou cada segunda-feira. A escala de meses não tem */
export function marcasMenores(inicio: string, totalDias: number, px: number, escala: EscalaGantt): MarcaGantt[] {
    if (escala === 'mes') return [];
    const passo = escala === 'dia' ? 1 : 7;
    const marcas: MarcaGantt[] = [];
    for (let d = 0; d < totalDias; d += passo) {
        const data = somarDias(inicio, d);
        const diaDaSemana = new Date(`${data}T00:00:00Z`).getUTCDay();
        marcas.push({
            esquerda: d * px,
            largura: Math.min(passo, totalDias - d) * px,
            rotulo: escala === 'dia' ? data.slice(8) : `${data.slice(8)}/${data.slice(5, 7)}`,
            destaque: escala === 'dia' && (diaDaSemana === 0 || diaDaSemana === 6),
        });
    }
    return marcas;
}

/** Posição da barra dentro do período, em px; nula se a faixa está toda fora */
export function posicaoDaBarra(faixa: FaixaOs, inicio: string, totalDias: number, px: number) {
    const comeco = diasEntre(inicio, faixa.inicio);
    const termino = diasEntre(inicio, faixa.fim) + 1;
    if (termino <= 0 || comeco >= totalDias) return null;
    const de = Math.max(comeco, 0);
    const ate = Math.min(termino, totalDias);
    return { esquerda: de * px, largura: Math.max((ate - de) * px, 8), cortadaNoInicio: comeco < 0, cortadaNoFim: termino > totalDias };
}

/** Ordena pela data de início, depois pelo prazo e pelo número */
export const ordenarPorFaixa = (ordens: OrdemServicoResponse[]): OrdemServicoResponse[] =>
    [...ordens].sort((a, b) => {
        const fa = faixaDaOs(a);
        const fb = faixaDaOs(b);
        return fa.inicio.localeCompare(fb.inicio) || fa.fim.localeCompare(fb.fim) || a.id - b.id;
    });
