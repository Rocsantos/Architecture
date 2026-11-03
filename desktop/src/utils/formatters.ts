/** Remove tudo que não for dígito */
export const somenteDigitos = (valor?: string | null): string => (valor ?? '').replace(/\D/g, '');

export const formatarCpf = (cpf?: string | null): string => {
    if (!cpf) return '—';
    const c = somenteDigitos(cpf);
    return c.length === 11 ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : cpf;
};

export const formatarCnpj = (cnpj?: string | null): string => {
    if (!cnpj) return '—';
    const c = somenteDigitos(cnpj);
    return c.length === 14 ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : cnpj;
};

export const formatarTelefone = (tel?: string | null): string => {
    if (!tel) return '—';
    const num = somenteDigitos(tel);
    if (num.length === 11) return num.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    if (num.length === 10) return num.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
    return tel;
};

export const formatarCep = (cep?: string | null): string => {
    if (!cep) return '—';
    const c = somenteDigitos(cep);
    return c.length === 8 ? c.replace(/^(\d{5})(\d{3})$/, '$1-$2') : cep;
};

export const formatarDataBR = (d?: string | Date | null): string => {
    if (!d) return '—';
    const data = new Date(d);
    return isNaN(data.getTime()) ? '—' : data.toLocaleDateString('pt-BR');
};

/** Converte uma data para o formato aceito por <input type="date"> (yyyy-mm-dd) */
export const paraInputDate = (d?: string | Date | null): string => {
    if (!d) return '';
    const data = new Date(d);
    return isNaN(data.getTime()) ? '' : data.toISOString().split('T')[0];
};

/** Converte o valor de um <input type="date"> em ISO, ou null se vazio */
export const inputDateParaIso = (valor: string): string | null =>
    valor ? new Date(valor).toISOString() : null;
