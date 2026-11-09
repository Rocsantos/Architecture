import type { CampoMesclagem, ModeloContratoPayload, ModeloContratoResponse } from '../../services/modelosContrato.service';

export const LIMITE_TITULO = 100;
/** Igual ao `TAMANHO_MAXIMO_TEXTO` do backend */
export const LIMITE_TEXTO = 100_000;

export interface ModeloContratoForm {
    titulo: string;
    /** Valor do select: vazio até escolher */
    tipoServicoId: string;
    texto: string;
    padrao: boolean;
}

export const formInicial = (): ModeloContratoForm => ({ titulo: '', tipoServicoId: '', texto: '', padrao: false });

export const formDoModelo = (modelo: ModeloContratoResponse): ModeloContratoForm => ({
    titulo: modelo.titulo,
    tipoServicoId: String(modelo.tipoServicoId),
    texto: modelo.texto,
    padrao: modelo.padrao,
});

/** Chaves `{{...}}` do texto que não estão na lista de campos. O backend recusa o texto com elas. */
export function camposDesconhecidos(texto: string, campos: CampoMesclagem[]): string[] {
    const conhecidas = new Set(campos.map(c => c.chave));
    const usadas = [...texto.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map(m => m[1]);
    return [...new Set(usadas.filter(chave => !conhecidas.has(chave)))];
}

export function validarModelo(form: ModeloContratoForm): string | null {
    if (!form.titulo.trim()) return 'Informe o título do modelo.';
    if (!form.tipoServicoId) return 'Escolha o tipo de serviço do modelo.';
    if (!form.texto.trim()) return 'Escreva o texto do modelo.';
    return null;
}

export const paraPayload = (form: ModeloContratoForm): ModeloContratoPayload => ({
    titulo: form.titulo.trim(),
    tipoServicoId: Number(form.tipoServicoId),
    texto: form.texto,
    padrao: form.padrao,
});
