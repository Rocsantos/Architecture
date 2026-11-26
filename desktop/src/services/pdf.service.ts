// Geração de PDF no desktop (ADR 007). O texto vem pronto do backend: aqui só se diagrama.
// O jsPDF é carregado sob demanda, para não pesar na abertura do app.

export interface PdfDeTexto {
    texto: string;
    /** Linha de identificação no rodapé de cada página (ex.: "Contrato nº 7 · Versão 2") */
    identificacao: string;
    /** SHA-256 do texto selado, impresso no rodapé para conferência */
    hash: string;
}

const PAGINA = { largura: 210, altura: 297 };
const MARGEM = { lateral: 22, topo: 22, base: 24 };
const FONTE_CORPO = 11;
const ALTURA_LINHA = 5.6;

/** Fonte padrão do PDF (Helvetica) só cobre o Latin-1. Troca a pontuação tipográfica comum pelo equivalente simples. */
const TROCAS: [RegExp, string][] = [
    [/[\u2018\u2019\u201A\u2032]/g, "'"],
    [/[\u201C\u201D\u201E\u2033]/g, '"'],
    [/[\u2013\u2014\u2212]/g, '-'],
    [/\u2026/g, '...'],
    [/[\u2022\u25CF\u25AA]/g, '-'],
    [/[\u00A0\u2007\u202F]/g, ' '],
    [/\t/g, '    '],
];

export function textoParaFontePadrao(texto: string): string {
    const trocado = TROCAS.reduce((atual, [padrao, troca]) => atual.replace(padrao, troca), texto);
    // Qualquer outro caractere fora do Latin-1 apareceria corrompido
    return trocado.replace(/[^\n\r\u0020-\u00FF]/gu, '?');
}

/** Monta um PDF A4 com o texto em parágrafos, quebra de página e rodapé com identificação, hash e paginação. */
export async function gerarPdfDeTexto({ texto, identificacao, hash }: PdfDeTexto): Promise<Uint8Array> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const larguraUtil = PAGINA.largura - MARGEM.lateral * 2;
    const limite = PAGINA.altura - MARGEM.base;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(FONTE_CORPO);
    doc.setTextColor(20);

    let y = MARGEM.topo;
    for (const paragrafo of textoParaFontePadrao(texto).replace(/\r\n?/g, '\n').split('\n')) {
        const linhas: string[] = paragrafo.trim() ? doc.splitTextToSize(paragrafo, larguraUtil) : [''];
        for (const linha of linhas) {
            if (y > limite) {
                doc.addPage();
                y = MARGEM.topo;
            }
            doc.text(linha, MARGEM.lateral, y);
            y += ALTURA_LINHA;
        }
    }

    const total = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= total; pagina++) {
        doc.setPage(pagina);
        doc.setFontSize(7.5);
        doc.setTextColor(110);
        doc.setDrawColor(200);
        doc.line(MARGEM.lateral, PAGINA.altura - 16, PAGINA.largura - MARGEM.lateral, PAGINA.altura - 16);
        doc.text(textoParaFontePadrao(identificacao), MARGEM.lateral, PAGINA.altura - 12);
        doc.text(`Página ${pagina} de ${total}`, PAGINA.largura - MARGEM.lateral, PAGINA.altura - 12, { align: 'right' });
        doc.text(`SHA-256 do texto: ${hash}`, MARGEM.lateral, PAGINA.altura - 8);
    }

    return new Uint8Array(doc.output('arraybuffer'));
}

/** Bloco do relatório: um título de seção (ou nenhum) e as perguntas com as respostas */
export interface BlocoDeRelatorio {
    titulo: string | null;
    itens: { rotulo: string; valor: string; titulo?: boolean }[];
}

export interface PdfDeRelatorio {
    titulo: string;
    /** Linhas abaixo do título, como cliente e data */
    cabecalho: string[];
    blocos: BlocoDeRelatorio[];
    /** Linha de identificação no rodapé de cada página */
    identificacao: string;
}

/** Relatório A4 em blocos: título, cabeçalho e cada pergunta com a resposta abaixo (ADR 016) */
export async function gerarPdfDeRelatorio({ titulo, cabecalho, blocos, identificacao }: PdfDeRelatorio): Promise<Uint8Array> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const larguraUtil = PAGINA.largura - MARGEM.lateral * 2;
    const limite = PAGINA.altura - MARGEM.base;
    let y = MARGEM.topo;

    const escrever = (texto: string, { tamanho = FONTE_CORPO, negrito = false, cor = 20, recuo = 0, depois = 0 } = {}) => {
        doc.setFont('helvetica', negrito ? 'bold' : 'normal');
        doc.setFontSize(tamanho);
        doc.setTextColor(cor);
        const altura = tamanho * 0.5;
        for (const linha of doc.splitTextToSize(textoParaFontePadrao(texto), larguraUtil - recuo) as string[]) {
            if (y > limite) {
                doc.addPage();
                y = MARGEM.topo;
            }
            doc.text(linha, MARGEM.lateral + recuo, y);
            y += altura;
        }
        y += depois;
    };

    escrever(titulo, { tamanho: 16, negrito: true, depois: 2 });
    for (const linha of cabecalho) escrever(linha, { tamanho: 10, cor: 90 });
    y += 4;

    for (const bloco of blocos) {
        if (bloco.titulo) {
            y += 2;
            escrever(bloco.titulo, { tamanho: 13, negrito: true, depois: 1 });
        }
        for (const item of bloco.itens) {
            if (item.titulo) {
                escrever(item.rotulo, { tamanho: 11, negrito: true, depois: 1 });
                continue;
            }
            escrever(item.rotulo, { tamanho: 9, cor: 90 });
            escrever(item.valor || '—', { tamanho: FONTE_CORPO, recuo: 2, depois: 2 });
        }
    }

    const total = doc.getNumberOfPages();
    for (let pagina = 1; pagina <= total; pagina++) {
        doc.setPage(pagina);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(110);
        doc.setDrawColor(200);
        doc.line(MARGEM.lateral, PAGINA.altura - 16, PAGINA.largura - MARGEM.lateral, PAGINA.altura - 16);
        doc.text(textoParaFontePadrao(identificacao), MARGEM.lateral, PAGINA.altura - 12);
        doc.text(`Página ${pagina} de ${total}`, PAGINA.largura - MARGEM.lateral, PAGINA.altura - 12, { align: 'right' });
    }
    return new Uint8Array(doc.output('arraybuffer'));
}
