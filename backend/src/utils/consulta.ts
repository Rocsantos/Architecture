import { BadRequestException, Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';

/**
 * Pipes de query string para filtros em lista e por data.
 * Aceitam `?x=1,2` e `?x=1&x=2`. Valor ausente ou vazio vira `undefined`.
 */

const itensDaLista = (valor: unknown): string[] =>
    (Array.isArray(valor) ? valor.join(',') : String(valor))
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);

const vazio = (valor: unknown) => valor === undefined || valor === null || valor === '';

/** Lista de ids inteiros positivos, sem repetição */
@Injectable()
export class ParseListaIntPipe implements PipeTransform<unknown, number[] | undefined> {
    transform(valor: unknown, metadata: ArgumentMetadata): number[] | undefined {
        if (vazio(valor)) return undefined;
        const itens = itensDaLista(valor);
        if (!itens.every(item => /^\d+$/.test(item))) {
            throw new BadRequestException(`${metadata.data} deve ser uma lista de números separados por vírgula.`);
        }
        return [...new Set(itens.map(Number))];
    }
}

/** Lista de códigos de um conjunto fixo, sem repetição */
export class ParseListaCodigoPipe implements PipeTransform<unknown, string[] | undefined> {
    constructor(private readonly permitidos: readonly string[]) { }

    transform(valor: unknown, metadata: ArgumentMetadata): string[] | undefined {
        if (vazio(valor)) return undefined;
        const itens = [...new Set(itensDaLista(valor))];
        const invalidos = itens.filter(item => !this.permitidos.includes(item));
        if (invalidos.length) {
            throw new BadRequestException(`${metadata.data} aceita só ${this.permitidos.join(', ')}. Recebido: ${invalidos.join(', ')}.`);
        }
        return itens;
    }
}

/** Data de calendário no formato AAAA-MM-DD */
@Injectable()
export class ParseDataPipe implements PipeTransform<unknown, string | undefined> {
    transform(valor: unknown, metadata: ArgumentMetadata): string | undefined {
        if (vazio(valor)) return undefined;
        const texto = typeof valor === 'string' ? valor : '';
        const data = new Date(`${texto}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== texto) {
            throw new BadRequestException(`${metadata.data} deve ser uma data no formato AAAA-MM-DD.`);
        }
        return texto;
    }
}
