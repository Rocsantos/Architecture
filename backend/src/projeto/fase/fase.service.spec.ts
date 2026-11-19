import { ConflictException, NotFoundException } from '@nestjs/common';
import { FaseService } from './fase.service.js';

const criarPrisma = () => ({
    fase: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        aggregate: vi.fn().mockResolvedValue({ _max: { ordem: 3 } }),
        create: vi.fn().mockResolvedValue({ id: 4 }),
        update: vi.fn().mockResolvedValue({ id: 4 }),
    },
});

const servico = (prisma: ReturnType<typeof criarPrisma>) => new FaseService(prisma as never);

describe('FaseService', () => {
    it('lista as fases ativas na ordem das colunas, filtrando pelo nome', async () => {
        const prisma = criarPrisma();
        await servico(prisma).faseBuscarTodos(2, 5, { nome: ' ante ' });
        expect(prisma.fase.findMany).toHaveBeenCalledWith({
            where: { ativo: true, nome: { contains: 'ante' } },
            skip: 5,
            take: 5,
            orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
        });
    });

    it('fase nova sem ordem vira a última coluna', async () => {
        const prisma = criarPrisma();
        await servico(prisma).faseCadastrar({ nome: ' Anteprojeto ' });
        expect(prisma.fase.create).toHaveBeenCalledWith({ data: { nome: 'Anteprojeto', ordem: 4, ativo: true } });
    });

    it('nome de fase ativa repetido responde 409; de fase desativada, reativa', async () => {
        const prisma = criarPrisma();
        prisma.fase.findUnique.mockResolvedValueOnce({ id: 2, ativo: true });
        await expect(servico(prisma).faseCadastrar({ nome: 'Anteprojeto' })).rejects.toBeInstanceOf(ConflictException);

        prisma.fase.findUnique.mockResolvedValueOnce({ id: 2, ativo: false });
        await servico(prisma).faseCadastrar({ nome: 'Anteprojeto', ordem: 1 });
        expect(prisma.fase.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { ativo: true, ordem: 1 } });
    });

    it('renomear para o nome de outra fase responde 409', async () => {
        const prisma = criarPrisma();
        prisma.fase.findUnique.mockResolvedValueOnce({ id: 4, ativo: true }).mockResolvedValueOnce({ id: 2, ativo: true });
        await expect(servico(prisma).faseAtualizar(4, { nome: 'Executivo' })).rejects.toBeInstanceOf(ConflictException);
    });

    it('desativar fase inexistente responde 404', async () => {
        await expect(servico(criarPrisma()).faseDeletar(9)).rejects.toBeInstanceOf(NotFoundException);
    });
});
