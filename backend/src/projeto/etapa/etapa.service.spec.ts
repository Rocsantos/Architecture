import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EtapaService } from './etapa.service.js';

const criarPrisma = () => {
    const prisma = {
        etapa: {
            count: vi.fn().mockResolvedValue(2),
            findMany: vi.fn().mockResolvedValue([{ id: 1 }, { id: 2 }]),
            findUnique: vi.fn().mockResolvedValue({ id: 1, tipoServicoId: 4 }),
            create: vi.fn().mockResolvedValue({ id: 3 }),
            update: vi.fn().mockReturnValue('operacao'),
            aggregate: vi.fn().mockResolvedValue({ _max: { ordem: 2 } }),
        },
        tipoServico: { findFirst: vi.fn().mockResolvedValue({ id: 4 }) },
        $transaction: vi.fn().mockResolvedValue([]),
    };
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new EtapaService(prisma as never);

describe('EtapaService', () => {
    it('etapaBuscarTodos filtra por tipo e título, na ordem do checklist', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaBuscarTodos(1, 50, { tipoServicoId: 4, titulo: 'est' });
        expect(prisma.etapa.findMany).toHaveBeenCalledWith(expect.objectContaining({
            where: { ativo: true, tipoServicoId: 4, titulo: { contains: 'est' } },
            orderBy: [{ tipoServicoId: 'asc' }, { ordem: 'asc' }, { id: 'asc' }],
        }));
    });

    it('etapa nova entra no fim do checklist do tipo', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaCadastrar({ tipoServicoId: 4, titulo: 'Executivo' });
        expect(prisma.etapa.create.mock.calls[0][0].data.ordem).toBe(3);
    });

    it('recusa tipo de serviço inexistente', async () => {
        const prisma = criarPrisma();
        prisma.tipoServico.findFirst.mockResolvedValue(null);
        await expect(servico(prisma).etapaCadastrar({ tipoServicoId: 9, titulo: 'X' })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('etapaOrdenar grava a posição de cada etapa', async () => {
        const prisma = criarPrisma();
        await servico(prisma).etapaOrdenar({ tipoServicoId: 4, etapaIds: [2, 1] });
        expect(prisma.etapa.update).toHaveBeenNthCalledWith(1, { where: { id: 2 }, data: { ordem: 1 } });
        expect(prisma.etapa.update).toHaveBeenNthCalledWith(2, { where: { id: 1 }, data: { ordem: 2 } });
        expect(prisma.$transaction).toHaveBeenCalledWith(['operacao', 'operacao']);
    });

    it.each([
        ['faltando uma etapa', [2]],
        ['com etapa de outro tipo', [1, 2, 9]],
        ['com repetição', [1, 1, 2]],
    ])('etapaOrdenar recusa lista %s', async (_, etapaIds) => {
        const prisma = criarPrisma();
        await expect(servico(prisma).etapaOrdenar({ tipoServicoId: 4, etapaIds })).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });
});
