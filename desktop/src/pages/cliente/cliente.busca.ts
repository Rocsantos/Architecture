import type { ClienteResponse } from '../../services/clientes.service';
import { somenteDigitos } from '../../utils/formatters';

/** Retorna o CPF quando o termo é um CPF completo (apenas dígitos, pontos e traço) */
export const cpfDoTermo = (termo: string): string | null => {
    const digitos = somenteDigitos(termo);
    return digitos.length === 11 && /^[\d.\-\s]+$/.test(termo.trim()) ? digitos : null;
};

/** Filtragem local pelos campos visíveis de um cliente */
export const correspondeBusca = (c: ClienteResponse, termo: string) => {
    const texto = termo.toLowerCase();
    const digitos = somenteDigitos(termo);
    const campos = [c.pf?.nome, c.email, c.pj?.razaoSocial, c.pj?.nomeFantasia, c.pf?.rg?.rg];
    const numericos = [c.pf?.cpf, c.pj?.cnpj, c.celular, c.telefone];
    return (
        campos.some(v => v?.toLowerCase().includes(texto)) ||
        (digitos !== '' && numericos.some(v => somenteDigitos(v).includes(digitos)))
    );
};
