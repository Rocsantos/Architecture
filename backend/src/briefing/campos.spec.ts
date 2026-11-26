import { BadRequestException } from '@nestjs/common';
import { CampoDeEntrada, validarEstrutura } from './campos.js';

const campo = (tipo: string, chave: string, extra: Partial<CampoDeEntrada> = {}): CampoDeEntrada => ({ tipo, rotulo: ` ${chave} `, chave, ...extra });
const casa = (campos: CampoDeEntrada[]) => campo('GRUPO', 'casas', { rotulo: 'Casa', campos });

describe('estrutura do modelo de briefing (ADR 016)', () => {
    it('normaliza: limpa textos e só guarda o que vale para o tipo', () => {
        const [texto, checklist, titulo] = validarEstrutura([
            campo('TEXTO_CURTO', 'nome', { ajuda: '  ', comQuantidade: true, opcoes: ['x'] }),
            campo('CHECKLIST', 'ambientes', { comQuantidade: true, opcoes: [' Piscina ', '', 'Sauna'] }),
            campo('TITULO', 'secao', { obrigatorio: true }),
        ]);
        expect(texto).toMatchObject({ rotulo: 'nome', ajuda: null, comQuantidade: false, opcoes: null });
        expect(checklist).toMatchObject({ comQuantidade: true, opcoes: ['Piscina', 'Sauna'] });
        expect(titulo.obrigatorio).toBe(false);
    });

    it('aceita grupo com campos do cadastro dentro', () => {
        const [grupo] = validarEstrutura([casa([campo('ENDERECO_IMOVEL', 'endereco'), campo('TIPO_IMOVEL', 'tipo'), campo('NUMERO', 'quartos')])]);
        expect(grupo.campos.map(c => c.chave)).toEqual(['endereco', 'tipo', 'quartos']);
    });

    it.each([
        ['formulário vazio', [], 'ao menos um campo'],
        ['chave repetida, mesmo dentro do grupo', [campo('NUMERO', 'quartos'), casa([campo('NUMERO', 'quartos')])], 'se repete'],
        ['chave fora do padrão', [campo('NUMERO', 'Quartos')], 'letra minúscula'],
        ['grupo dentro de grupo', [casa([campo('GRUPO', 'comodos', { campos: [campo('NUMERO', 'x')] })])], 'dentro de outro grupo'],
        ['grupo vazio', [casa([])], 'ao menos um campo dentro'],
        ['campos dentro de quem não é grupo', [campo('NUMERO', 'x', { campos: [campo('NUMERO', 'y')] })], 'Só o grupo'],
        ['seleção sem opções', [campo('SELECAO', 'x', { opcoes: [' '] })], 'ao menos uma opção'],
        ['opção repetida', [campo('CHECKLIST', 'x', { opcoes: ['A', 'A'] })], 'repetidas'],
        ['dois endereços no mesmo nível', [campo('ENDERECO_IMOVEL', 'a'), campo('ENDERECO_IMOVEL', 'b'), campo('TIPO_IMOVEL', 't')], 'no máximo um'],
        ['endereço sem tipo de imóvel', [casa([campo('ENDERECO_IMOVEL', 'endereco')])], 'Tipo de imóvel'],
        ['tipo desconhecido', [campo('COR', 'x')], 'desconhecido'],
    ])('recusa %s', (_, campos, mensagem) => {
        expect(() => validarEstrutura(campos)).toThrow(BadRequestException);
        expect(() => validarEstrutura(campos)).toThrow(mensagem);
    });

    it('o endereço fora dos grupos e outro dentro do grupo não se misturam', () => {
        expect(() => validarEstrutura([
            campo('ENDERECO_IMOVEL', 'principal'), campo('TIPO_IMOVEL', 'tipoPrincipal'),
            casa([campo('ENDERECO_IMOVEL', 'endereco'), campo('TIPO_IMOVEL', 'tipo')]),
        ])).not.toThrow();
    });
});
