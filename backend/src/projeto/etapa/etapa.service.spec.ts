import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EtapaService } from './etapa.service.js';

const criarPrisma = () => {
    const prisma = {
        etapa: {
            count: vi.fn().mockResolvedValue(2),
            findMany: vi.fn().mockResolvedValue([{ id: 1, faseId: 7 }, { id: 2, faseId: 8 }]),
            findUnique: vi.fn().mockResolvedValue({ id: 1, tipoServicoId: 4, faseId: 7 }),
            create: vi.fn().mockResolvedValue({ id: 3 }),
            update: vi.fn().mockReturnValue('atualizacao'),
            aggregate: vi.fn().mockResolvedValue({ _max: { ordem: 2 } }),
        },
        etapaConexao: {
            findMany: vi.fn().mockResolvedValue([{ origemId: 1, destinoId: 2 }]),
            deleteMany: vi.fn().mockReturnValue('limpeza'),
            createMany: vi.fn(),
        },
        fase: {
            count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)),
            findMany: vi.fn().mockResolvedValue([{ id: 7 }, { id: 8 }]),
        },
        tipoServico: {
            findFirst: vi.fn().mockResolvedValue({
                id: 4, titulo: 'Arquitetura Residencial', associados: [{ associado: { id: 5, titulo: '3D' } }],
            }),
        },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((arg: unknown) => (typeof arg === 'function' ? arg(prisma) : Promise.resolve(arg)));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new EtapaService(prisma as never);

describe('EtapaService', () => {
    it('etapaBuscarTodos filtra por tipo e título, na ordem das fases e dos cards', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaBuscarTodos(1, 50, { tipoServicoId: 4, titulo: 'est' });
        expect(prisma.etapa.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { ativo: true, tipoServicoId: 4, titulo: { contains: 'est' } },
            orderBy: [{ tipoServicoId: 'asc' }, { fase: { ordem: 'asc' } }, { ordem: 'asc' }, { id: 'asc' }],
        }));
    });

    it('etapa nova entra no fim da coluna da fase', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaCadastrar({ tipoServicoId: 4, faseId: 7, titulo: 'Executivo' });
        expect(prisma.etapa.aggregate).toHaveBeenCalledWith({ where: { faseId: 7, ativo: true }, _max: { ordem: true } });
        expect(prisma.etapa.create.mock.calls[0][0].data).toMatchObject({ faseId: 7, ordem: 3 });
    });

    it('recusa tipo de serviço inexistente', async () => {
        const prisma = criarPrisma();
        prisma.tipoServico.findFirst.mockResolvedValue(null);
        await expect(servico(prisma).etapaCadastrar({ tipoServicoId: 9, faseId: 7, titulo: 'X' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa fase inexistente ou inativa', async () => {
        const prisma = criarPrisma();
        prisma.fase.count.mockResolvedValue(0);
        await expect(servico(prisma).etapaCadastrar({ tipoServicoId: 4, faseId: 99, titulo: 'X' })).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.etapa.create).not.toHaveBeenCalled();
    });

    it('trocar a fase leva a etapa ao fim da coluna nova', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaAtualizar(1, { faseId: 8 });
        expect(prisma.etapa.update.mock.calls[0][0].data).toMatchObject({ faseId: 8, ordem: 3 });
    });

    describe('template (fluxo)', () => {
        it('com associados, traz as etapas do tipo e dos filhos e as setas entre elas', async () => {
            const prisma = criarPrisma();
            const fluxo = await servico(prisma).etapaBuscarFluxo(4, true);

            expect(prisma.etapa.findMany.mock.calls[0][0].where).toEqual({ ativo: true, tipoServicoId: { in: [4, 5] } });
            expect(prisma.etapaConexao.findMany.mock.calls[0][0].where).toEqual({ origemId: { in: [1, 2] }, destinoId: { in: [1, 2] } });
            expect(fluxo.tipos).toEqual([{ id: 4, titulo: 'Arquitetura Residencial' }, { id: 5, titulo: '3D' }]);
        });

        it('sem associados, só as etapas do próprio tipo', async () => {
            const prisma = criarPrisma();
            await servico(prisma).etapaBuscarFluxo(4);
            expect(prisma.etapa.findMany.mock.calls[0][0].where.tipoServicoId).toEqual({ in: [4] });
        });

        it('grava fase e posição de cada etapa e troca as setas entre elas', async () => {
            const prisma = criarPrisma();
            const resultado = await servico(prisma).etapaSalvarFluxo({
                posicoes: [{ id: 1, faseId: 8, ordem: 1 }, { id: 2, faseId: 8, ordem: 2 }],
                conexoes: [{ origemId: 1, destinoId: 2 }, { origemId: 1, destinoId: 2 }],
            });

            expect(prisma.etapa.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { faseId: 8, ordem: 1 } });
            expect(prisma.etapaConexao.deleteMany).toHaveBeenCalledWith({ where: { origemId: { in: [1, 2] }, destinoId: { in: [1, 2] } } });
            expect(prisma.etapaConexao.createMany).toHaveBeenCalledWith({ data: [{ origemId: 1, destinoId: 2 }] });
            expect(resultado).toEqual({ etapas: 2, conexoes: 1 });
        });

        it.each([
            ['card repetido', { posicoes: [{ id: 1, faseId: 7, ordem: 1 }, { id: 1, faseId: 7, ordem: 2 }], conexoes: [] }],
            ['seta para o próprio card', { posicoes: [{ id: 1, faseId: 7, ordem: 1 }], conexoes: [{ origemId: 1, destinoId: 1 }] }],
            ['seta para card de fora', { posicoes: [{ id: 1, faseId: 7, ordem: 1 }], conexoes: [{ origemId: 1, destinoId: 9 }] }],
        ])('recusa %s', async (_, fluxo) => {
            const prisma = criarPrisma();
            await expect(servico(prisma).etapaSalvarFluxo(fluxo)).rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });

        it('recusa etapa desativada', async () => {
            const prisma = criarPrisma();
            prisma.etapa.count.mockResolvedValue(1);
            await expect(servico(prisma).etapaSalvarFluxo({
                posicoes: [{ id: 1, faseId: 7, ordem: 1 }, { id: 2, faseId: 7, ordem: 2 }],
                conexoes: [],
            })).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    it('desativar a etapa tira as setas dela', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaDeletar(1);
        expect(prisma.etapaConexao.deleteMany).toHaveBeenCalledWith({ where: { OR: [{ origemId: 1 }, { destinoId: 1 }] } });
        expect(prisma.etapa.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { ativo: false } });
    });
});
