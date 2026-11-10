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

/** Data de um instante (ex.: criadoEm), no fuso local */
export const formatarDataBR = (d?: string | Date | null): string => {
    if (!d) return '—';
    const data = new Date(d);
    return isNaN(data.getTime()) ? '—' : data.toLocaleDateString('pt-BR');
};

/**
 * Data de calendário, sem horário (ex.: prazo, nascimento). Esses campos são gravados
 * como meia-noite UTC a partir do <input type="date">, então são exibidos em UTC —
 * no fuso local (UTC-3) apareceriam com um dia a menos.
 */
export const formatarDataCalendario = (d?: string | Date | null): string => {
    if (!d) return '—';
    const data = new Date(d);
    return isNaN(data.getTime()) ? '—' : data.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
};

/** Data de hoje (fuso local) no formato yyyy-mm-dd do <input type="date"> */
export const hojeInputDate = (): string => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Diferença em dias entre duas datas yyyy-mm-dd (b - a) */
export const diasEntre = (a: string, b: string): number =>
    Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Soma dias a uma data yyyy-mm-dd (negativo subtrai) */
export const somarDias = (data: string, dias: number): string =>
    new Date(Date.parse(`${data}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Converte uma data para o formato aceito por <input type="date"> (yyyy-mm-dd) */
export const paraInputDate = (d?: string | Date | null): string => {
    if (!d) return '';
    const data = new Date(d);
    return isNaN(data.getTime()) ? '' : data.toISOString().split('T')[0];
};

/** Converte o valor de um <input type="date"> em ISO, ou null se vazio */
export const inputDateParaIso = (valor: string): string | null =>
    valor ? new Date(valor).toISOString() : null;
