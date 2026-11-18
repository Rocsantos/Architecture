import {
    CAMPOS_MESCLAGEM,
    ContratoParaMesclagem,
    camposDesconhecidos,
    dataPorExtenso,
    hashDoTexto,
    listarEmTexto,
    mesclar,
    servicosEmTexto,
    valoresMesclagem,
} from './mesclagem.js';

const contratoPF: ContratoParaMesclagem = {
    id: 7,
    titulo: 'Reforma da residência',
    cliente: {
        email: 'maria@email.com',
        celular: '11987654321',
        telefone: null,
        pf: {
            nome: 'Maria da Silva',
            cpf: '12345678900',
            rg: { rg: '123456789', orgao: 'SSP', uf: 'SP' },
            estadocivil: { desc: 'Casada' },
        },
    },
    pj: null,
    imovel: {
        logradouro: 'Rua das Flores',
        numero: '123',
        complemento: 'apto 4',
        bairro: 'Centro',
        cidade: 'São Paulo',
        estado: 'SP',
        cep: '01001000',
    },
    tiposServico: [{ tipoServico: { id: 1, titulo: 'Projeto Arquitetônico' } }, { tipoServico: { id: 2, titulo: 'Projeto Elétrico' } }],
};

const contratoPJ: ContratoParaMesclagem = {
    ...contratoPF,
    pj: {
        razaoSocial: 'Silva Arquitetura Ltda',
        cnpj: '12345678000190',
        representanteCargo: 'Sócio-Administrador',
        // Representante que não é o cliente
        representante: { nome: 'João Souza', cpf: '98765432100', rg: { rg: '987654321', orgao: 'SSP', uf: 'RJ' }, estadocivil: null },
    },
};

/** Cliente só pessoa jurídica: sem PF */
const contratoSoPJ: ContratoParaMesclagem = {
    ...contratoPJ,
    cliente: { email: null, celular: '11987654321', telefone: null, pf: null },
};

// 12h em Brasília (15h UTC)
const HOJE = new Date('2026-11-09T15:00:00Z');

describe('mesclagem', () => {
    it('todo campo do catálogo tem valor', () => {
        const valores = valoresMesclagem(contratoPF, HOJE);
        for (const { chave } of CAMPOS_MESCLAGEM) {
            expect(valores, chave).toHaveProperty([chave]);
        }
    });

    it('cliente PF: nome e documento vêm da pessoa física, campos de PJ ficam vazios', () => {
        const v = valoresMesclagem(contratoPF, HOJE);
        expect(v['cliente.nome']).toBe('Maria da Silva');
        expect(v['cliente.documento']).toBe('123.456.789-00');
        expect(v['cliente.rg']).toBe('123456789 SSP/SP');
        expect(v['cliente.cnpj']).toBe('');
        expect(v['cliente.representante']).toBe('');
        expect(v['cliente.telefone']).toBe('(11) 98765-4321');
    });

    it('contrato em nome da empresa: nome e documento vêm da empresa, CPF e RG vêm do representante', () => {
        const v = valoresMesclagem(contratoPJ, HOJE);
        expect(v['cliente.nome']).toBe('Silva Arquitetura Ltda');
        expect(v['cliente.documento']).toBe('12.345.678/0001-90');
        expect(v['cliente.representante']).toBe('João Souza');
        expect(v['cliente.representanteCargo']).toBe('Sócio-Administrador');
        expect(v['cliente.cpf']).toBe('987.654.321-00');
        expect(v['cliente.rg']).toBe('987654321 SSP/RJ');
        expect(v['cliente.estadoCivil']).toBe('');
    });

    it('cliente só PJ e sem e-mail: usa a empresa e deixa o e-mail vazio', () => {
        const v = valoresMesclagem(contratoSoPJ, HOJE);
        expect(v['cliente.nome']).toBe('Silva Arquitetura Ltda');
        expect(v['cliente.cpf']).toBe('987.654.321-00');
        expect(v['cliente.email']).toBe('');
    });

    it('empresa sem representante: campos de quem assina ficam vazios na prévia', () => {
        const v = valoresMesclagem({ ...contratoSoPJ, pj: { ...contratoPJ.pj!, representante: null } }, HOJE);
        expect(v['cliente.representante']).toBe('');
        expect(v['cliente.cpf']).toBe('');
        expect(v['cliente.rg']).toBe('');
    });

    it('imóvel, contrato e data por extenso', () => {
        const v = valoresMesclagem(contratoPF, HOJE);
        expect(v['imovel.endereco']).toBe('Rua das Flores, 123 (apto 4) - Centro, São Paulo/SP, CEP 01001-000');
        expect(v['contrato.numero']).toBe('7');
        expect(v['contrato.servicos']).toBe('Projeto Arquitetônico e Projeto Elétrico');
        expect(v['data.hoje']).toBe('9 de novembro de 2026');
    });

    it('a data usa o fuso de Brasília, não o do container', () => {
        // 1h UTC do dia 10 ainda é dia 9 em Brasília
        expect(dataPorExtenso(new Date('2026-11-10T01:00:00Z'))).toBe('9 de novembro de 2026');
    });

    it('contrato.servicos agrupa os filhos marcados sob o pai, como no checklist em árvore (ADR 012)', () => {
        const tipos = [
            { tipoServico: { id: 7, titulo: 'Projeto Elétrico' } },
            { tipoServico: { id: 3, titulo: '3D', referentes: [{ servicoPaiId: 1 }] } },
            { tipoServico: { id: 1, titulo: 'Arquitetura Residencial' } },
            { tipoServico: { id: 2, titulo: 'Projeto Básico', referentes: [{ servicoPaiId: 1 }, { servicoPaiId: 9 }] } },
            // Filho sem o pai marcado fica sozinho
            { tipoServico: { id: 5, titulo: 'Layout Humanizado', referentes: [{ servicoPaiId: 8 }] } },
        ];
        expect(servicosEmTexto(tipos)).toBe('Arquitetura Residencial (3D e Projeto Básico), Layout Humanizado e Projeto Elétrico');
    });

    it('listarEmTexto junta com vírgula e "e"', () => {
        expect(listarEmTexto([])).toBe('');
        expect(listarEmTexto(['A'])).toBe('A');
        expect(listarEmTexto(['A', 'B', 'C'])).toBe('A, B e C');
    });

    it('mesclar troca os campos, aceita espaços dentro das chaves e mantém o que não tem valor', () => {
        const texto = 'Contratante: {{ cliente.nome }}, {{cliente.documento}}. {{outro.campo}}';
        expect(mesclar(texto, valoresMesclagem(contratoPF, HOJE)))
            .toBe('Contratante: Maria da Silva, 123.456.789-00. {{outro.campo}}');
    });

    it('mesclar não interpreta "$" do valor como padrão de troca', () => {
        expect(mesclar('{{cliente.nome}}', { 'cliente.nome': 'A $& B' })).toBe('A $& B');
    });

    it('camposDesconhecidos lista cada chave fora do catálogo uma vez', () => {
        expect(camposDesconhecidos('{{cliente.nome}} {{cliente.nme}} {{cliente.nme}} {{x}}')).toEqual(['cliente.nme', 'x']);
        expect(camposDesconhecidos('Sem campos')).toEqual([]);
    });

    it('hashDoTexto é o SHA-256 em hexadecimal e muda com o texto', () => {
        const hash = hashDoTexto('contrato');
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        expect(hashDoTexto('contrato')).toBe(hash);
        expect(hashDoTexto('contrato.')).not.toBe(hash);
    });
});
