import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LeadService } from './lead.service.js';

const leadCom = (extra: object = {}) => ({
    id: 4, nome: 'Carla', email: 'carla@email.com', celular: null, meioContatoId: 1, clienteId: null, ativo: true, ...extra,
});

const criarPrisma = (lead: unknown = leadCom()) => ({
    lead: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(lead),
        create: vi.fn().mockResolvedValue({ id: 4 }),
        update: vi.fn().mockResolvedValue({ id: 4 }),
    },
    meioContato: {
        findUnique: vi.fn().mockResolvedValue({ id: 1 }),
        findMany: vi.fn().mockResolvedValue([{ id: 1, nome: 'WhatsApp' }]),
    },
});

const servico = (prisma: ReturnType<typeof criarPrisma>) => new LeadService(prisma as never);

describe('LeadService', () => {
    describe('leadBuscarTodos', () => {
        it('pagina, ordena pelo contato mais antigo e só traz leads ativos que não viraram cliente', async () => {
            const prisma = criarPrisma();
            const resultado = await servico(prisma).leadBuscarTodos(2, 20);

            expect(prisma.lead.findMany).toHaveBeenCalledWith(expect.objectContaining({
                skip: 20,
                take: 20,
                where: { ativo: true, clienteId: null },
                orderBy: [{ ultimoContatoEm: 'asc' }, { id: 'asc' }],
            }));
            expect(resultado).toMatchObject({ total: 1, pagina: 2, tamanho: 20 });
        });

        it('filtra por busca, meio de contato, período de criação e tempo sem contato', async () => {
            const prisma = criarPrisma();
            await servico(prisma).leadBuscarTodos(1, 10, {
                busca: '(11) 98765', meioContatoId: 2, criadoDe: '2026-11-01', criadoAte: '2026-11-30', ultimoContatoAte: '2026-10-31',
            });

            const { where } = prisma.lead.findMany.mock.calls[0][0];
            expect(where.OR).toEqual([
                { nome: { contains: '(11) 98765' } },
                { email: { contains: '(11) 98765' } },
                { celular: { contains: '1198765' } },
            ]);
            expect(where.meioContatoId).toBe(2);
            // Dias de Brasília: o fim do dia 30 é o começo do dia 1º
            expect(where.criadoEm).toEqual({ gte: new Date('2026-11-01T03:00:00Z'), lt: new Date('2026-12-01T03:00:00Z') });
            expect(where.ultimoContatoEm).toEqual({ lte: new Date('2026-10-31T00:00:00Z') });
        });

        it('busca sem dígitos não procura no celular', async () => {
            const prisma = criarPrisma();
            await servico(prisma).leadBuscarTodos(1, 10, { busca: 'carla' });
            expect(prisma.lead.findMany.mock.calls[0][0].where.OR).toHaveLength(2);
        });
    });

    describe('cadastro', () => {
        it('exige e-mail ou celular', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).leadCadastrar({ nome: 'Carla', email: '', celular: null, meioContatoId: 1 }))
                .rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.lead.create).not.toHaveBeenCalled();
        });

        it('recusa meio de contato inexistente', async () => {
            const prisma = criarPrisma();
            prisma.meioContato.findUnique.mockResolvedValue(null);
            await expect(servico(prisma).leadCadastrar({ nome: 'Carla', celular: '11987654321', meioContatoId: 9 }))
                .rejects.toBeInstanceOf(NotFoundException);
        });

        it('sem data de contato, grava hoje; com data, grava o dia informado', async () => {
            const prisma = criarPrisma();
            await servico(prisma).leadCadastrar({ nome: ' Carla ', celular: '11987654321', meioContatoId: 1 });
            const hoje = prisma.lead.create.mock.calls[0][0].data;
            expect(hoje).toMatchObject({ nome: 'Carla', email: null, celular: '11987654321' });
            expect(hoje.ultimoContatoEm.toISOString()).toMatch(/T00:00:00\.000Z$/);

            await servico(prisma).leadCadastrar({ nome: 'Ana', email: 'ana@email.com', meioContatoId: 1, ultimoContatoEm: '2026-11-05' });
            expect(prisma.lead.create.mock.calls[1][0].data.ultimoContatoEm).toEqual(new Date('2026-11-05T00:00:00Z'));
        });
    });

    describe('edição e exclusão', () => {
        it('registra o último contato', async () => {
            const prisma = criarPrisma();
            await servico(prisma).leadAtualizar(4, { ultimoContatoEm: '2026-11-12' });
            expect(prisma.lead.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 4 },
                data: { ultimoContatoEm: new Date('2026-11-12T00:00:00Z') },
            }));
        });

        it('recusa apagar o único contato', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).leadAtualizar(4, { email: null })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('lead convertido em cliente não muda', async () => {
            const prisma = criarPrisma(leadCom({ clienteId: 12 }));
            await expect(servico(prisma).leadAtualizar(4, { nome: 'Carla' })).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.lead.update).not.toHaveBeenCalled();
        });

        it('leadBuscarPorId lança NotFound', async () => {
            await expect(servico(criarPrisma(null)).leadBuscarPorId(9)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('leadDeletar desativa', async () => {
            const prisma = criarPrisma();
            await servico(prisma).leadDeletar(4);
            expect(prisma.lead.update).toHaveBeenCalledWith({ where: { id: 4 }, data: { ativo: false } });
        });
    });
});
