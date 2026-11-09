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
