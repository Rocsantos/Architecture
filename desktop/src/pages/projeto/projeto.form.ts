export const LIMITE_TITULO = 100;
export const LIMITE_OBSERVACAO = 255;

/** O projeto nasce na assinatura do contrato (ADR 013): aqui só mudam título e observação */
export interface ProjetoForm {
    titulo: string;
    observacao: string;
}

export function validarProjeto(form: ProjetoForm): string | null {
    if (!form.titulo.trim()) return 'Informe o título do projeto.';
    return null;
}
