import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { BriefingService } from './briefing.service.js';

const tipo = (codigo: string) => ({ id: codigo.length, codigo, nome: codigo });
const campo = (id: number, codigo: string, extra: object = {}) => ({
    id, paiId: null, rotulo: `Campo ${id}`, chave: `campo${id}`, ajuda: null, obrigatorio: false, comQuantidade: false,
    opcoes: null, ordem: id, tipoCampo: tipo(codigo), ...extra,
});

/** Grupo Casa (2) com endereço (3) e tipo de imóvel (4); quartos (5) fora do grupo */
const CAMPOS = [
    { ...campo(2, 'GRUPO', { rotulo: 'Casa' }), filhos: [campo(3, 'ENDERECO_IMOVEL', { paiId: 2 }), campo(4, 'TIPO_IMOVEL', { paiId: 2 })] },
    { ...campo(5, 'NUMERO'), filhos: [] },
];
const ENDERECO = { cep: '11000000', estado: 'SP', cidade: 'Santos', bairro: 'Centro', logradouro: 'Rua A', numero: '1', complemento: null };

const briefingCom = (extra: object = {}) => ({
    id: 4, clienteId: 1, leadId: null, titulo: 'Casas', modelo: { id: 1, titulo: 'Residencial' }, cliente: null, lead: null,
    documento: null, contratos: [], campos: CAMPOS,
    respostas: [
        { id: 20, campoId: 2, instancia: 0, valor: 1, imovelId: null },
        { id: 21, campoId: 3, instancia: 1, valor: ENDERECO, imovelId: 50 },
        { id: 22, campoId: 4, instancia: 1, valor: 1, imovelId: null },
        { id: 23, campoId: 5, instancia: 0, valor: 3, imovelId: null },
    ],
    ...extra,
});

const criarPrisma = (briefing: unknown = briefingCom()) => {
    let proximo = 100;
    const prisma = {
        briefing: {
            findFirst: vi.fn().mockResolvedValue(briefing),
            create: vi.fn().mockResolvedValue({ id: 4 }),
            update: vi.fn(),
        },
        modeloBriefing: {
            findFirst: vi.fn().mockResolvedValue({
                id: 1,
                campos: [
                    { ...campo(8, 'GRUPO', { rotulo: 'Casa', chave: 'casas' }), filhos: [campo(9, 'CHECKLIST', { paiId: 8, opcoes: ['Piscina'], comQuantidade: true })] },
                ],
            }),
        },
        campoBriefing: { create: vi.fn().mockImplementation(() => Promise.resolve({ id: proximo++ })) },
        respostaBriefing: { create: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
        lead: { findFirst: vi.fn().mockResolvedValue({ clienteId: null }) },
        cliente: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
        tipoImovel: { count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)) },
        tipoServico: { count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)) },
        imovel: {
            findMany: vi.fn().mockResolvedValue([]),
            create: vi.fn().mockResolvedValue({ id: 60, cep: '11000000', numero: '1', complemento: null }),
        },
        // Cargo com Criar em Clientes, lido pelo cargoPermite
        usuario: { findUnique: vi.fn().mockResolvedValue({ ativo: true, cargo: { nome: 'SOCIO', ativo: true, permissoes: [{ criar: true }] } }) },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new BriefingService(prisma as never);
const USUARIO = '0b6f2c1e-0000-4000-8000-000000000001';

describe('BriefingService (ADR 016)', () => {
    describe('cadastro', () => {
        it('copia os campos do modelo, com os de dentro do grupo ligados à cópia do grupo', async () => {
            const prisma = criarPrisma();
            await servico(prisma).briefingCadastrar({ modeloBriefingId: 1, clienteId: 1, titulo: ' Casas ', data: '2026-11-19' }, USUARIO);

            expect(prisma.briefing.create.mock.calls[0][0].data).toMatchObject({
                modeloBriefingId: 1, clienteId: 1, leadId: null, titulo: 'Casas', data: new Date('2026-11-19T00:00:00.000Z'), criadoPorId: USUARIO,
            });
            const [grupo, checklist] = prisma.campoBriefing.create.mock.calls.map(([{ data }]) => data);
            expect(grupo).toMatchObject({ briefingId: 4, paiId: null, chave: 'casas', ordem: 1 });
            expect(checklist).toMatchObject({ briefingId: 4, paiId: 100, opcoes: ['Piscina'], comQuantidade: true });
        });

        it('exige cliente ou lead', async () => {
            await expect(servico(criarPrisma()).briefingCadastrar({ modeloBriefingId: 1, titulo: 'X', data: '2026-11-19' }, USUARIO))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('lead já convertido leva o briefing ao cliente dele', async () => {
            const prisma = criarPrisma();
            prisma.lead.findFirst.mockResolvedValue({ clienteId: 7 });
            await servico(prisma).briefingCadastrar({ modeloBriefingId: 1, leadId: 3, titulo: 'X', data: '2026-11-19' }, USUARIO);
            expect(prisma.briefing.create.mock.calls[0][0].data).toMatchObject({ clienteId: 7, leadId: 3 });
        });

        it('com contrato feito, o cliente não muda', async () => {
            const prisma = criarPrisma(briefingCom({ contratos: [{ id: 9 }] }));
            await expect(servico(prisma).briefingAtualizar(4, { clienteId: 2 })).rejects.toBeInstanceOf(ConflictException);
        });
    });

    describe('respostas', () => {
        it('mudar o endereço desfaz a ligação com o imóvel; resposta que não veio é apagada', async () => {
            const prisma = criarPrisma();
            await servico(prisma).briefingSalvarRespostas(4, {
                respostas: [
                    { campoId: 2, instancia: 0, valor: 1 },
                    { campoId: 3, instancia: 1, valor: { ...ENDERECO, numero: '2' } },
                    { campoId: 4, instancia: 1, valor: 1 },
                ],
            });

            expect(prisma.respostaBriefing.update).toHaveBeenCalledWith({
                where: { id: 21 },
                data: { valor: { ...ENDERECO, numero: '2' }, imovelId: null },
            });
            // Grupo e tipo não mudaram: nada a gravar
            expect(prisma.respostaBriefing.update).toHaveBeenCalledTimes(1);
            expect(prisma.respostaBriefing.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [23] } } });
        });

        it('recusa resposta numa repetição que o grupo não tem', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).briefingSalvarRespostas(4, {
                respostas: [{ campoId: 2, instancia: 0, valor: 1 }, { campoId: 4, instancia: 2, valor: 1 }],
            })).rejects.toThrow('"Casa 2" não existe');
        });

        it('recusa campo fora do grupo com repetição', async () => {
            await expect(servico(criarPrisma()).briefingSalvarRespostas(4, { respostas: [{ campoId: 5, instancia: 1, valor: 2 }] }))
                .rejects.toBeInstanceOf(BadRequestException);
        });
    });

    describe('imóveis para o contrato', () => {
        it('exige Criar ou Editar em Clientes', async () => {
            const prisma = criarPrisma();
            prisma.usuario.findUnique.mockResolvedValue({ ativo: true, cargo: { nome: 'ESTAGIARIO', ativo: true, permissoes: [{ ver: true }] } });
            await expect(servico(prisma).briefingCriarImoveis(4, USUARIO)).rejects.toBeInstanceOf(ForbiddenException);
        });

        it('briefing de lead precisa virar cliente antes', async () => {
            await expect(servico(criarPrisma(briefingCom({ clienteId: null, leadId: 3 }))).briefingCriarImoveis(4, USUARIO))
                .rejects.toThrow('converta o lead em cliente');
        });

        it('reaproveita o imóvel do cliente com o mesmo endereço', async () => {
            const prisma = criarPrisma();
            prisma.imovel.findMany.mockResolvedValue([{ id: 50, cep: '11000000', numero: '1', complemento: null }]);
            const resultado = await servico(prisma).briefingCriarImoveis(4, USUARIO);

            expect(prisma.imovel.create).not.toHaveBeenCalled();
            expect(resultado.imoveis).toEqual([{ rotulo: 'Casa 1', imovelId: 50, criado: false }]);
        });

        it('cria o imóvel do cliente com tipo e liga à resposta do endereço', async () => {
            const prisma = criarPrisma();
            const resultado = await servico(prisma).briefingCriarImoveis(4, USUARIO);

            expect(prisma.imovel.create.mock.calls[0][0].data).toMatchObject({
                cep: '11000000', logradouro: 'Rua A', tipoImovelId: 1, clientes: { create: { clienteId: 1 } },
            });
            expect(prisma.respostaBriefing.update).toHaveBeenCalledWith({ where: { id: 21 }, data: { imovelId: 60 } });
            expect(resultado.imoveis).toEqual([{ rotulo: 'Casa 1', imovelId: 60, criado: true }]);
        });

        it('sugestão do contrato: os imóveis já criados e os que faltam criar', async () => {
            const resultado = await servico(criarPrisma()).briefingBuscarContrato(4);
            expect(resultado).toEqual({
                briefingId: 4, clienteId: 1, titulo: 'Casas', pendentes: [],
                imoveis: [{ imovelId: 50, rotulo: 'Casa 1', tipoServicoIds: [] }],
            });
        });
    });
});
