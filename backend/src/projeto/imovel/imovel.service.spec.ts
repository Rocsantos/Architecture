import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ImovelService, validarImovelDoCliente } from './imovel.service.js';

const imovelCom = (extra: object = {}) => ({ id: 7, ativo: true, clientes: [{ clienteId: 1 }], ...extra });

const criarPrisma = (imovel: unknown = imovelCom()) => {
    const prisma = {
        imovel: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([]),
            findFirst: vi.fn().mockResolvedValue(imovel),
            findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 7 }),
            create: vi.fn().mockResolvedValue({ id: 7 }),
            update: vi.fn().mockResolvedValue({ id: 7 }),
        },
        clienteImovel: {
            createMany: vi.fn().mockResolvedValue({ count: 1 }),
            deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        cliente: { findMany: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: number) => ({ id })))) },
        tipoImovel: {
            findUnique: vi.fn().mockResolvedValue({ id: 1 }),
            findMany: vi.fn().mockResolvedValue([{ id: 1, nome: 'Casa' }]),
        },
        meioContato: { findUnique: vi.fn().mockResolvedValue({ id: 1 }) },
        pessoaFisica: {
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockResolvedValue({ id: 30 }),
            update: vi.fn(),
        },
        pessoaJuridica: {
            findUnique: vi.fn().mockResolvedValue({ id: 40 }),
            create: vi.fn().mockResolvedValue({ id: 41 }),
            update: vi.fn(),
        },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new ImovelService(prisma as never);

const novo = {
    tipoImovelId: 1,
    cep: '01310100',
    estado: 'sp',
    cidade: ' São Paulo ',
    bairro: 'Bela Vista',
    logradouro: 'Avenida Paulista',
    numero: '1000',
    clienteIds: [1, 1, 2],
};

describe('ImovelService', () => {
    describe('imovelBuscarTodos', () => {
        it('pagina e só traz imóveis ativos', async () => {
            const prisma = criarPrisma();
            const resultado = await servico(prisma).imovelBuscarTodos(2, 20);

            expect(prisma.imovel.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20, where: { ativo: true } }));
            expect(resultado).toMatchObject({ total: 1, pagina: 2, tamanho: 20 });
        });

        it('filtra pelo cliente e procura o texto no endereço e os dígitos no CEP', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelBuscarTodos(1, 10, { busca: '01310-100', clienteId: 3 });

            const { where } = prisma.imovel.findMany.mock.calls[0][0];
            expect(where.clientes).toEqual({ some: { clienteId: 3 } });
            expect(where.OR).toContainEqual({ cep: { contains: '01310100' } });
            expect(where.OR).toContainEqual({ logradouro: { contains: '01310-100' } });
        });

        it('busca sem dígitos não procura no CEP', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelBuscarTodos(1, 10, { busca: 'Paulista' });
            expect(prisma.imovel.findMany.mock.calls[0][0].where.OR).not.toContainEqual(expect.objectContaining({ cep: expect.anything() }));
        });
    });

    it('imovelBuscarPorId: imóvel inexistente ou inativo responde 404', async () => {
        await expect(servico(criarPrisma(null)).imovelBuscarPorId(7)).rejects.toBeInstanceOf(NotFoundException);
    });

    describe('imovelCadastrar', () => {
        it('grava o endereço limpo e vincula cada cliente uma vez', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelCadastrar(novo);

            const { data } = prisma.imovel.create.mock.calls[0][0];
            expect(data).toMatchObject({ tipoImovelId: 1, estado: 'SP', cidade: 'São Paulo' });
            expect(data.clientes).toEqual({ create: [{ clienteId: 1 }, { clienteId: 2 }] });
        });

        it('exige ao menos um cliente', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).imovelCadastrar({ ...novo, clienteIds: [] })).rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.imovel.create).not.toHaveBeenCalled();
        });

        it('recusa cliente inexistente ou inativo', async () => {
            const prisma = criarPrisma();
            prisma.cliente.findMany.mockResolvedValue([{ id: 1 }]);
            await expect(servico(prisma).imovelCadastrar(novo)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('recusa tipo de imóvel inexistente', async () => {
            const prisma = criarPrisma();
            prisma.tipoImovel.findUnique.mockResolvedValue(null);
            await expect(servico(prisma).imovelCadastrar(novo)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('recusa canal de contato inexistente', async () => {
            const prisma = criarPrisma();
            prisma.meioContato.findUnique.mockResolvedValue(null);
            await expect(servico(prisma).imovelCadastrar({ ...novo, proprietarioMeioContatoId: 99 })).rejects.toBeInstanceOf(NotFoundException);
        });

        it('recusa proprietário pessoa física e empresa ao mesmo tempo', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).imovelCadastrar({ ...novo, proprietarioPfId: 3, proprietarioPjId: 4 }))
                .rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.imovel.create).not.toHaveBeenCalled();
        });

        it('proprietário que não é o cliente: cria a pessoa física e guarda o contato no imóvel', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelCadastrar({
                ...novo,
                proprietarioPf: { cpf: '12345678900', nome: 'João Souza' },
                proprietarioMeioContatoId: 1,
                proprietarioContato: ' 11987654321 ',
            });

            expect(prisma.pessoaFisica.create).toHaveBeenCalled();
            expect(prisma.imovel.create.mock.calls[0][0].data).toMatchObject({
                proprietarioPfId: 30,
                proprietarioPjId: null,
                proprietarioMeioContatoId: 1,
                proprietarioContato: '11987654321',
            });
        });

        it('empresa proprietária com CNPJ já cadastrado: atualiza e usa a que existe', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelCadastrar({ ...novo, proprietarioPj: { cnpj: '12345678000190', razaoSocial: 'Silva Ltda' } });

            expect(prisma.pessoaJuridica.create).not.toHaveBeenCalled();
            expect(prisma.imovel.create.mock.calls[0][0].data).toMatchObject({ proprietarioPfId: null, proprietarioPjId: 40 });
        });

        it('recusa proprietário cadastrado que não existe', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).imovelCadastrar({ ...novo, proprietarioPfId: 99 })).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('imovelAtualizar', () => {
        it('responde 404 para imóvel inexistente', async () => {
            await expect(servico(criarPrisma(null)).imovelAtualizar(7, { numero: '2' })).rejects.toBeInstanceOf(NotFoundException);
        });

        it('sem campo de proprietário, não mexe no proprietário', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelAtualizar(7, { numero: '2' });
            expect(prisma.imovel.update.mock.calls[0][0].data).toEqual({ numero: '2' });
        });

        it('proprietários nulos removem o proprietário', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelAtualizar(7, { proprietarioPfId: null, proprietarioPjId: null });
            expect(prisma.imovel.update.mock.calls[0][0].data).toEqual({ proprietarioPfId: null, proprietarioPjId: null });
        });

        it('ignora nulo em campo obrigatório', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelAtualizar(7, { cep: null as never, tipoImovelId: null as never });
            expect(prisma.imovel.update.mock.calls[0][0].data).toEqual({});
        });
    });

    it('imovelDeletar desativa o imóvel', async () => {
        const prisma = criarPrisma();
        await servico(prisma).imovelDeletar(7);
        expect(prisma.imovel.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { ativo: false } });
    });

    describe('vínculos com clientes', () => {
        it('vincula sem duplicar', async () => {
            const prisma = criarPrisma();
            await servico(prisma).imovelVincularCliente(7, 2);
            expect(prisma.clienteImovel.createMany).toHaveBeenCalledWith({ data: [{ clienteId: 2, imovelId: 7 }], skipDuplicates: true });
        });

        it('recusa vincular a cliente inexistente', async () => {
            const prisma = criarPrisma();
            prisma.cliente.findMany.mockResolvedValue([]);
            await expect(servico(prisma).imovelVincularCliente(7, 2)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('desvincular um cliente que não é do imóvel responde 404', async () => {
            const prisma = criarPrisma();
            prisma.clienteImovel.deleteMany.mockResolvedValue({ count: 0 });
            await expect(servico(prisma).imovelDesvincularCliente(7, 2)).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('regra 1: validarImovelDoCliente', () => {
        it('aceita imóvel vinculado ao cliente', async () => {
            await expect(validarImovelDoCliente(criarPrisma() as never, 7, 1)).resolves.toBeUndefined();
        });

        it('recusa imóvel de outro cliente', async () => {
            await expect(validarImovelDoCliente(criarPrisma(imovelCom({ clientes: [] })) as never, 7, 1))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('recusa imóvel inexistente ou inativo', async () => {
            await expect(validarImovelDoCliente(criarPrisma(null) as never, 7, 1)).rejects.toBeInstanceOf(NotFoundException);
        });
    });
});
