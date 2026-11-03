/**
 * Guarda no sessionStorage apenas o ID numérico do registro em edição; os dados
 * são sempre recarregados do backend ao abrir o formulário.
 */
export function criarSessaoEdicao(chave: string) {
    return {
        definir(id: number) {
            sessionStorage.setItem(chave, String(id));
        },
        obter(): number | null {
            const id = Number(sessionStorage.getItem(chave));
            return Number.isInteger(id) && id > 0 ? id : null;
        },
        limpar() {
            sessionStorage.removeItem(chave);
        },
    };
}
