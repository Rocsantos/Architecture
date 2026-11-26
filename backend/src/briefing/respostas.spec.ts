import { BadRequestException } from '@nestjs/common';
import {
    CampoDoBriefing,
    imoveisDoBriefing,
    NomesDoCatalogo,
    normalizarValor,
    pendencias,
    relatorioDoBriefing,
    RespostaDoBriefing,
    valoresDeMesclagem,
} from './respostas.js';

const campo = (id: number, codigo: string, extra: Partial<CampoDoBriefing> = {}): CampoDoBriefing => ({
    id,
    paiId: null,
    rotulo: `Campo ${id}`,
    chave: `campo${id}`,
    obrigatorio: false,
    comQuantidade: false,
    opcoes: null,
    ordem: id,
    tipoCampo: { codigo },
    ...extra,
});

/** Serviços (1) fora do grupo, grupo Casa (2) com endereço (3), tipo (4), quartos (5) e serviços (6); observações (7) */
const CAMPOS: CampoDoBriefing[] = [
    campo(1, 'TIPOS_SERVICO', { rotulo: 'Serviços', chave: 'servicos' }),
    campo(2, 'GRUPO', { rotulo: 'Casa', chave: 'casas', obrigatorio: true }),
    campo(3, 'ENDERECO_IMOVEL', { paiId: 2, rotulo: 'Endereço', chave: 'endereco', ordem: 1, obrigatorio: true }),
    campo(4, 'TIPO_IMOVEL', { paiId: 2, rotulo: 'Tipo', chave: 'tipo', ordem: 2 }),
    campo(5, 'NUMERO', { paiId: 2, rotulo: 'Quartos', chave: 'quartos', ordem: 3, obrigatorio: true }),
    campo(6, 'TIPOS_SERVICO', { paiId: 2, rotulo: 'Serviços da casa', chave: 'servicosCasa', ordem: 4 }),
    campo(7, 'TEXTO_LONGO', { rotulo: 'Observações', chave: 'observacoes', ordem: 9 }),
];

const ENDERECO = { cep: '11000000', estado: 'SP', cidade: 'Santos', bairro: 'Centro', logradouro: 'Rua A', numero: '1', complemento: null };

const RESPOSTAS: RespostaDoBriefing[] = [
    { id: 1, campoId: 1, instancia: 0, valor: [10] },
    { id: 2, campoId: 2, instancia: 0, valor: 2 },
    { id: 3, campoId: 3, instancia: 1, valor: ENDERECO, imovelId: 50 },
    { id: 4, campoId: 4, instancia: 1, valor: 1 },
    { id: 5, campoId: 5, instancia: 1, valor: 3 },
    { id: 6, campoId: 3, instancia: 2, valor: { ...ENDERECO, numero: '2' } },
    { id: 7, campoId: 6, instancia: 2, valor: [11] },
];

const NOMES: NomesDoCatalogo = {
    tiposImovel: new Map([[1, 'Casa']]),
    tiposServico: new Map([[10, 'Projeto Arquitetônico'], [11, 'Projeto Elétrico']]),
};

describe('respostas do briefing (ADR 016)', () => {
    describe('normalizarValor', () => {
        it('resposta vazia não é gravada', () => {
            expect(normalizarValor(campo(1, 'TEXTO_CURTO'), '   ')).toBeNull();
            expect(normalizarValor(campo(1, 'CHECKLIST', { opcoes: ['A'] }), [])).toBeNull();
            expect(normalizarValor(campo(1, 'GRUPO'), 0)).toBeNull();
        });

        it('checklist com quantidade: confere as opções, põe 1 na falta e segue a ordem do campo', () => {
            const checklist = campo(1, 'CHECKLIST', { comQuantidade: true, opcoes: ['Suíte', 'Piscina'] });
            expect(normalizarValor(checklist, [{ opcao: 'Piscina' }, { opcao: 'Suíte', quantidade: 2 }]))
                .toEqual([{ opcao: 'Suíte', quantidade: 2 }, { opcao: 'Piscina', quantidade: 1 }]);
            expect(() => normalizarValor(checklist, [{ opcao: 'Sauna' }])).toThrow('não é uma das opções');
        });

        it('endereço: só dígitos no CEP e UF em maiúsculas', () => {
            expect(normalizarValor(campo(1, 'ENDERECO_IMOVEL'), { ...ENDERECO, cep: '11000-000', estado: 'sp' }))
                .toEqual({ ...ENDERECO, cep: '11000000', estado: 'SP' });
            expect(() => normalizarValor(campo(1, 'ENDERECO_IMOVEL'), { cep: '123' })).toThrow('8 dígitos');
        });

        it.each([
            ['NUMERO', 'três'],
            ['DATA', '19/11/2026'],
            ['SIM_NAO', 'sim'],
            ['AREA_TOTAL', -5],
            ['TIPOS_SERVICO', ['a']],
            ['TITULO', 'x'],
        ])('recusa valor fora do formato em %s', (codigo, valor) => {
            expect(() => normalizarValor(campo(1, codigo), valor)).toThrow(BadRequestException);
        });

        it('seleção só aceita uma das opções', () => {
            expect(normalizarValor(campo(1, 'SELECAO', { opcoes: ['Reforma'] }), 'Reforma')).toBe('Reforma');
            expect(() => normalizarValor(campo(1, 'SELECAO', { opcoes: ['Reforma'] }), 'Nova')).toThrow(BadRequestException);
        });
    });

    it('pendências: obrigatórios sem resposta, em cada repetição do grupo', () => {
        expect(pendencias(CAMPOS, RESPOSTAS)).toEqual(['Casa 2 › Quartos']);
        expect(pendencias(CAMPOS, [])).toEqual(['Casa (adicione ao menos um)']);
    });

    it('relatório: blocos na ordem do formulário, com cada casa num bloco', () => {
        const blocos = relatorioDoBriefing(CAMPOS, RESPOSTAS, NOMES);
        expect(blocos.map(b => b.titulo)).toEqual([null, 'Casa 1', 'Casa 2', null]);
        expect(blocos[0].itens).toEqual([{ rotulo: 'Serviços', valor: 'Projeto Arquitetônico' }]);
        expect(blocos[1].itens).toContainEqual({ rotulo: 'Endereço', valor: 'Rua A, 1 - Centro, Santos/SP, CEP 11000-000' });
        expect(blocos[1].itens).toContainEqual({ rotulo: 'Tipo', valor: 'Casa' });
        expect(blocos[2].itens).toContainEqual({ rotulo: 'Quartos', valor: '' });
        expect(blocos[3].itens).toEqual([{ rotulo: 'Observações', valor: '' }]);
    });

    it('mesclagem: {{briefing.chave}}, com a resposta de cada repetição do grupo', () => {
        const valores = valoresDeMesclagem(CAMPOS, RESPOSTAS, NOMES);
        expect(valores['briefing.servicos']).toBe('Projeto Arquitetônico');
        expect(valores['briefing.quartos']).toBe('Casa 1: 3');
        expect(valores['briefing.casas']).toBe('2');
        expect(valores['briefing.observacoes']).toBe('');
    });

    it('imóveis: um por casa com endereço; sem serviços na casa, valem os de fora do grupo', () => {
        expect(imoveisDoBriefing(CAMPOS, RESPOSTAS)).toEqual([
            { respostaId: 3, rotulo: 'Casa 1', endereco: ENDERECO, tipoImovelId: 1, areaTotal: null, areaUtil: null, tipoServicoIds: [10], imovelId: 50 },
            {
                respostaId: 6, rotulo: 'Casa 2', endereco: { ...ENDERECO, numero: '2' }, tipoImovelId: null, areaTotal: null, areaUtil: null,
                tipoServicoIds: [11], imovelId: null,
            },
        ]);
    });
});
