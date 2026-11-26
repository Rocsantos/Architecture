import { BadRequestException, ConflictException } from '@nestjs/common';
import { ClienteService, ICliente } from './cliente.service.js';

const PF = { cpf: '12345678901', nome: 'Maria da Silva' };
const EMPRESA = { cnpj: '12345678000199', razaoSocial: 'Silva Ltda' };

const criarPrisma = (atual: object | null = { id: 1, pfId: 5, email: 'maria@email.com', celular: null }) => {
    const prisma = {
        cliente: {
            findUnique: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.email ? null : atual)),
            findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 1 }),
            create: vi.fn().mockResolvedValue({ id: 1 }),
            update: vi.fn().mockResolvedValue({ id: 1 }),
        },
        pessoaFisica: {
            // Por CPF: pessoa nova. Por id: a PF existe
            findUnique: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id ? { id: where.id } : null)),
            create: vi.fn().mockResolvedValue({ id: 5 }),
            update: vi.fn().mockResolvedValue({ id: 5 }),
        },
        pessoaJuridica: {
            findUnique: vi.fn().mockResolvedValue(null),
            create: vi.fn().mockResolvedValue({ id: 3 }),
            update: vi.fn().mockResolvedValue({ id: 3 }),
        },
        clientePessoaJuridica: { deleteMany: vi.fn(), createMany: vi.fn() },
        lead: {
            findFirst: vi.fn().mockResolvedValue({ clienteId: null }),
            update: vi.fn(),
        },
        briefing: { updateMany: vi.fn() },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new ClienteService(prisma as never);
const cadastrar = (prisma: ReturnType<typeof criarPrisma>, data: ICliente) => servico(prisma).clienteCadastrar(data);

describe('ClienteService (ADR 010)', () => {
    describe('cadastro', () => {
        it('exige e-mail ou celular', async () => {
            const prisma = criarPrisma();
            await expect(cadastrar(prisma, { pf: PF, email: ' ', celular: null })).rejects.toThrow('Informe o e-mail ou o celular do cliente.');
        });

        it('aceita só o celular', async () => {
            const prisma = criarPrisma();
            await cadastrar(prisma, { pf: PF, celular: '11987654321' });
            expect(prisma.cliente.create.mock.calls[0][0].data).toMatchObject({ email: null, celular: '11987654321', pfId: 5 });
        });

        it('exige pessoa física ou ao menos uma empresa', async () => {
            const prisma = criarPrisma();
            await expect(cadastrar(prisma, { email: 'a@b.com', pessoasJuridicas: [] })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('recusa e-mail de outro cliente', async () => {
            const prisma = criarPrisma();
            prisma.cliente.findUnique.mockResolvedValue({ id: 2 });
            await expect(cadastrar(prisma, { pf: PF, email: 'maria@email.com' })).rejects.toBeInstanceOf(ConflictException);
        });

        it('cliente só PJ: cria a empresa e o vínculo, sem pessoa física', async () => {
            const prisma = criarPrisma();
            await cadastrar(prisma, { email: 'contato@silva.com', pessoasJuridicas: [EMPRESA] });

            expect(prisma.pessoaFisica.create).not.toHaveBeenCalled();
            expect(prisma.cliente.create.mock.calls[0][0].data).toMatchObject({ pfId: null, pessoasJuridicas: { create: [{ pjId: 3 }] } });
        });

        it('o cliente como representante: a empresa aponta para a PF do cliente', async () => {
            const prisma = criarPrisma();
            await cadastrar(prisma, { pf: PF, email: 'a@b.com', pessoasJuridicas: [{ ...EMPRESA, representanteEhCliente: true }] });
            expect(prisma.pessoaJuridica.create.mock.calls[0][0].data.representanteId).toBe(5);
        });

        it('cliente sem PF não pode ser o representante', async () => {
            const prisma = criarPrisma();
            await expect(cadastrar(prisma, { email: 'a@b.com', pessoasJuridicas: [{ ...EMPRESA, representanteEhCliente: true }] }))
                .rejects.toThrow('não tem pessoa física');
        });

        it('representante terceiro: grava a pessoa física e liga à empresa', async () => {
            const prisma = criarPrisma();
            prisma.pessoaFisica.create.mockResolvedValue({ id: 8 });
            await cadastrar(prisma, {
                email: 'a@b.com',
                pessoasJuridicas: [{ ...EMPRESA, representante: { cpf: '98765432100', nome: 'João Souza' } }],
            });
            expect(prisma.pessoaFisica.create.mock.calls[0][0].data).toMatchObject({ cpf: '98765432100', nome: 'João Souza' });
            expect(prisma.pessoaJuridica.create.mock.calls[0][0].data.representanteId).toBe(8);
        });

        it('recusa CPF que já é de outro cliente', async () => {
            const prisma = criarPrisma();
            prisma.pessoaFisica.findUnique.mockResolvedValue({ id: 5, cliente: { id: 9 } });
            await expect(cadastrar(prisma, { pf: PF, email: 'a@b.com' })).rejects.toThrow('já pertence ao cliente #9');
        });

        it('recusa CNPJ já cadastrado sem o id da empresa', async () => {
            const prisma = criarPrisma();
            prisma.pessoaJuridica.findUnique.mockResolvedValue({ id: 7 });
            await expect(cadastrar(prisma, { pf: PF, email: 'a@b.com', pessoasJuridicas: [EMPRESA] })).rejects.toBeInstanceOf(ConflictException);
        });

        it('converte o lead: o lead e os briefings dele passam a apontar para o cliente', async () => {
            const prisma = criarPrisma();
            await cadastrar(prisma, { pf: PF, email: 'a@b.com', leadId: 4 });
            expect(prisma.lead.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { clienteId: 1 } });
            expect(prisma.briefing.updateMany).toHaveBeenCalledWith({ where: { leadId: 4, clienteId: null }, data: { clienteId: 1 } });
        });

        it('recusa lead já convertido', async () => {
            const prisma = criarPrisma();
            prisma.lead.findFirst.mockResolvedValue({ clienteId: 12 });
            await expect(cadastrar(prisma, { pf: PF, email: 'a@b.com', leadId: 4 })).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.cliente.create).not.toHaveBeenCalled();
        });
    });

    describe('edição', () => {
        it('a lista de empresas substitui os vínculos', async () => {
            const prisma = criarPrisma();
            prisma.pessoaJuridica.findUnique.mockImplementation(({ where }) => Promise.resolve(where.id || where.cnpj ? { id: 3 } : null));
            await servico(prisma).clienteAtualizar(1, { pessoasJuridicas: [{ ...EMPRESA, id: 3 }] });

            expect(prisma.pessoaJuridica.update).toHaveBeenCalled();
            expect(prisma.clientePessoaJuridica.deleteMany).toHaveBeenCalledWith({ where: { clienteId: 1, pjId: { notIn: [3] } } });
            expect(prisma.clientePessoaJuridica.createMany).toHaveBeenCalledWith({ data: [{ clienteId: 1, pjId: 3 }], skipDuplicates: true });
        });

        it('cliente sem PF não fica sem empresa', async () => {
            const prisma = criarPrisma({ id: 1, pfId: null, email: 'a@b.com', celular: null });
            await expect(servico(prisma).clienteAtualizar(1, { pessoasJuridicas: [] })).rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.clientePessoaJuridica.deleteMany).not.toHaveBeenCalled();
        });

        it('recusa apagar o e-mail de quem não tem celular', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).clienteAtualizar(1, { email: null })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('atualiza a PF atual do cliente pelo id, mesmo com o CPF corrigido', async () => {
            const prisma = criarPrisma();
            await servico(prisma).clienteAtualizar(1, { pf: { ...PF, cpf: '12345678902' } });
            expect(prisma.pessoaFisica.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 5 } }));
            expect(prisma.pessoaFisica.create).not.toHaveBeenCalled();
        });
    });
});
