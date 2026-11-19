import { ConflictException } from '@nestjs/common';
import { ProjetoService } from './projeto.service.js';

const criarPrisma = () => {
    const prisma = {
        projeto: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([]),
            findFirst: vi.fn().mockResolvedValue({ id: 3, _count: { ordensDeServico: 0 } }),
            update: vi.fn(),
        },
    };
    return prisma;
};

/** O projeto nasce na assinatura do contrato (ADR 013): a criação é testada no contrato e em copiaTemplates */
const servico = (prisma: ReturnType<typeof criarPrisma>) => new ProjetoService(prisma as never);

describe('ProjetoService', () => {
    it('projetoBuscarTodos combina os filtros de cliente, título, usuário e tipo de serviço', async () => {
        const prisma = criarPrisma();
        const usuarioId = '00000000-0000-4000-8000-000000000009';
        await servico(prisma).projetoBuscarTodos(2, 5, { clienteId: 1, titulo: 'Ref', usuarioId, tipoServicoId: 4 });

        expect(prisma.projeto.findMany).toHaveBeenCalledWith(expect.objectContaining({
            skip: 5,
            take: 5,
            where: {
                ativo: true,
                contrato: { clienteId: 1, tiposServico: { some: { tipoServicoId: 4 } } },
                titulo: { contains: 'Ref' },
                ordensDeServico: { some: { ativo: true, OR: [{ responsavelId: usuarioId }, { revisorId: usuarioId }] } },
            },
        }));
    });

    it('projetoBuscarTodos sem filtros traz só os ativos', async () => {
        const prisma = criarPrisma();
        await servico(prisma).projetoBuscarTodos();
        expect(prisma.projeto.findMany.mock.calls[0][0].where).toEqual({ ativo: true });
    });

    it('projetoDeletar recusa projeto com OS ativas e desativa o vazio', async () => {
        const prisma = criarPrisma();
        prisma.projeto.findFirst.mockResolvedValueOnce({ id: 3, _count: { ordensDeServico: 2 } });
        await expect(servico(prisma).projetoDeletar(3)).rejects.toBeInstanceOf(ConflictException);

        await servico(prisma).projetoDeletar(3);
        expect(prisma.projeto.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { ativo: false } });
    });
});
