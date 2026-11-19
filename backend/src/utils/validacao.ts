import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';

/**
 * Traduz as mensagens padrão do class-validator para português.
 * Mensagem personalizada no decorator (opção `message`) não casa com nenhum padrão e é mantida.
 */
const TRADUCOES: Array<[RegExp, (campo: string, m: RegExpMatchArray) => string]> = [
    [/^should not be empty$/, (c) => `${c} é obrigatório`],
    [/^must be a string$/, (c) => `${c} deve ser um texto`],
    [/^must be an integer number$/, (c) => `${c} deve ser um número inteiro`],
    [/^must be a boolean value$/, (c) => `${c} deve ser verdadeiro ou falso`],
    [/^must be an array$/, (c) => `${c} deve ser uma lista`],
    [/^must be an email$/, (c) => `${c} deve ser um e-mail válido`],
    [/^must be a UUID$/, (c) => `${c} deve ser um UUID válido`],
    [/^must be a hexadecimal color$/, (c) => `${c} deve ser uma cor hexadecimal (ex.: #3B82F6)`],
    [/^must be a valid ISO 8601 date string$/, (c) => `${c} deve ser uma data válida (ex.: 2026-12-15)`],
    [/^must be shorter than or equal to (\d+) characters$/, (c, m) => `${c} deve ter no máximo ${m[1]} caracteres`],
    [/^must be longer than or equal to (\d+) characters$/, (c, m) => `${c} deve ter no mínimo ${m[1]} caracteres`],
    [/^must match .+ regular expression$/, (c) => `${c} está fora do formato esperado`],
    [/^must be either object or array$/, (c) => `${c} deve ser um objeto ou uma lista`],
    [/^must be a number conforming to the specified constraints$/, (c) => `${c} deve ser um número com no máximo 2 casas decimais`],
    [/^must not be less than (\S+)$/, (c, m) => `${c} deve ser no mínimo ${m[1]}`],
    [/^must not be greater than (\S+)$/, (c, m) => `${c} deve ser no máximo ${m[1]}`],
    [/^must be one of the following values: (.+)$/, (c, m) => `${c} deve ser um destes valores: ${m[1]}`],
];

function traduzir(campo: string, propriedade: string, mensagem: string): string {
    // Formato padrão: "[each value in ][nested property ]<propriedade> <regra>"
    const prefixo = /^(each value in )?(nested property )?/.exec(mensagem)?.[0] ?? '';
    const resto = mensagem.slice(prefixo.length);
    if (!resto.startsWith(`${propriedade} `)) return mensagem;

    const regra = resto.slice(propriedade.length + 1);
    const alvo = prefixo.startsWith('each') ? `cada item de ${campo}` : campo;
    for (const [padrao, montar] of TRADUCOES) {
        const m = padrao.exec(regra);
        if (m) return montar(alvo, m);
    }
    return mensagem;
}

/** Achata a árvore de erros em mensagens com o caminho completo do campo (ex.: pf.rg.uf, servicos[0].tipoServicoId). */
export function mensagensDeValidacao(erros: ValidationError[], pai = ''): string[] {
    return erros.flatMap((erro) => {
        const campo = /^\d+$/.test(erro.property)
            ? `${pai}[${erro.property}]`
            : pai ? `${pai}.${erro.property}` : erro.property;

        // Campo vazio falha em todas as regras ("texto", "máximo N"...). Basta avisar que é obrigatório.
        const { isNotEmpty, ...outras } = erro.constraints ?? {};
        const proprias = (isNotEmpty ? [isNotEmpty] : Object.values(outras)).map((msg) => traduzir(campo, erro.property, msg));
        return [...proprias, ...mensagensDeValidacao(erro.children ?? [], campo)];
    });
}

/** ValidationPipe global (usado em main.ts e nos testes). */
export function criarValidationPipe(): ValidationPipe {
    return new ValidationPipe({
        whitelist: true,
        transform: true,
        exceptionFactory: (erros) =>
            new BadRequestException({
                statusCode: 400,
                error: 'Dados inválidos',
                // Set: decorators com a mesma mensagem personalizada não repetem o aviso
                message: [...new Set(mensagensDeValidacao(erros))],
            }),
    });
}
