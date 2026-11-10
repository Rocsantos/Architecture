import { BadRequestException, type ArgumentMetadata } from '@nestjs/common';
import { ParseDataPipe, ParseListaCodigoPipe, ParseListaIntPipe } from './consulta.js';

const meta = (data: string): ArgumentMetadata => ({ type: 'query', data });

describe('ParseListaIntPipe', () => {
    const pipe = new ParseListaIntPipe();

    it('aceita lista separada por vírgula ou parâmetro repetido, sem repetir ids', () => {
        expect(pipe.transform('1, 2,2', meta('situacaoId'))).toEqual([1, 2]);
        expect(pipe.transform(['3', '4'], meta('situacaoId'))).toEqual([3, 4]);
    });

    it('ausente ou vazio vira undefined', () => {
        expect(pipe.transform(undefined, meta('tagId'))).toBeUndefined();
        expect(pipe.transform('', meta('tagId'))).toBeUndefined();
    });

    it('recusa item que não é inteiro positivo', () => {
        expect(() => pipe.transform('1,a', meta('tagId'))).toThrow(BadRequestException);
        expect(() => pipe.transform('-1', meta('tagId'))).toThrow(BadRequestException);
    });
});

describe('ParseListaCodigoPipe', () => {
    const pipe = new ParseListaCodigoPipe(['A_FAZER', 'CONCLUIDA']);

    it('aceita códigos do conjunto', () => {
        expect(pipe.transform('A_FAZER,CONCLUIDA,A_FAZER', meta('categoria'))).toEqual(['A_FAZER', 'CONCLUIDA']);
    });

    it('recusa código fora do conjunto', () => {
        expect(() => pipe.transform('A_FAZER,OUTRA', meta('categoria'))).toThrow(BadRequestException);
    });
});

describe('ParseDataPipe', () => {
    const pipe = new ParseDataPipe();

    it('aceita AAAA-MM-DD', () => {
        expect(pipe.transform('2026-11-10', meta('de'))).toBe('2026-11-10');
        expect(pipe.transform(undefined, meta('de'))).toBeUndefined();
    });

    it('recusa outro formato ou data que não existe', () => {
        expect(() => pipe.transform('10/11/2026', meta('de'))).toThrow(BadRequestException);
        expect(() => pipe.transform('2026-02-30', meta('ate'))).toThrow(BadRequestException);
    });
});
