import { empresasDoCliente, type ClienteResponse } from '../../services/clientes.service';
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
    const empresas = empresasDoCliente(c);
    const campos = [c.pf?.nome, c.email, c.pf?.rg?.rg, ...empresas.flatMap(e => [e.razaoSocial, e.nomeFantasia])];
    const numericos = [c.pf?.cpf, c.celular, c.telefone, ...empresas.map(e => e.cnpj)];
    return (
        campos.some(v => v?.toLowerCase().includes(texto)) ||
        (digitos !== '' && numericos.some(v => somenteDigitos(v).includes(digitos)))
    );
};
