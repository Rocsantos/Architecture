import { ConflictException, NotFoundException } from '@nestjs/common';
import { TagService } from './tag.service.js';

const URGENTE = { id: 1, nome: 'URGENTE', cor: '#FF3707', ativo: true };

const criarPrisma = () => ({
    tag: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn().mockResolvedValue([URGENTE]),
        findUnique: vi.fn().mockResolvedValue(URGENTE),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(({ data }) => Promise.resolve({ id: 2, ...data })),
        update: vi.fn().mockImplementation(({ where, data }) => Promise.resolve({ ...URGENTE, id: where.id, ...data })),
    },
});

const servico = (prisma: ReturnType<typeof criarPrisma>) => new TagService(prisma as never);

describe('TagService', () => {
    it('lista as ativas pelo nome, com o filtro por parte do nome', async () => {
        const prisma = criarPrisma();
        const resultado = await servico(prisma).tagBuscarTodos(2, 5, { nome: ' urg ' });
        expect(prisma.tag.findMany).toHaveBeenCalledWith({
            where: { ativo: true, nome: { contains: 'urg' } },
            skip: 5,
            take: 5,
            orderBy: { nome: 'asc' },
        });
        expect(resultado).toEqual({ total: 1, pagina: 2, tamanho: 5, tags: [URGENTE] });
    });

    it('busca por id e lança NotFound quando não existe', async () => {
        const prisma = criarPrisma();
        prisma.tag.findUnique.mockResolvedValue(null);
        await expect(servico(prisma).tagBuscarPorId(9)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('cadastra com o nome sem espaços nas pontas', async () => {
        const prisma = criarPrisma();
        await servico(prisma).tagCadastrar({ nome: '  EM DIA ', cor: '#DAD9DE' });
        expect(prisma.tag.create).toHaveBeenCalledWith({ data: { nome: 'EM DIA', cor: '#DAD9DE', ativo: true } });
    });

    it('recusa nome de uma tag ativa', async () => {
        const prisma = criarPrisma();
        prisma.tag.findFirst.mockResolvedValue(URGENTE);
        await expect(servico(prisma).tagCadastrar({ nome: 'URGENTE', cor: '#000000' })).rejects.toBeInstanceOf(ConflictException);
    });

    it('reativa a tag desativada com o mesmo nome, com a cor nova', async () => {
        const prisma = criarPrisma();
        prisma.tag.findFirst.mockResolvedValue({ ...URGENTE, ativo: false });
        await servico(prisma).tagCadastrar({ nome: 'URGENTE', cor: '#000000' });
        expect(prisma.tag.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { ativo: true, cor: '#000000' } });
        expect(prisma.tag.create).not.toHaveBeenCalled();
    });

    it('recusa renomear para o nome de outra tag', async () => {
        const prisma = criarPrisma();
        prisma.tag.findFirst.mockResolvedValue({ ...URGENTE, id: 2 });
        await expect(servico(prisma).tagAtualizar(1, { nome: 'URGENTE' })).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.tag.findFirst).toHaveBeenCalledWith({ where: { nome: 'URGENTE', id: { not: 1 } } });
    });

    it('atualiza só os campos enviados', async () => {
        const prisma = criarPrisma();
        await servico(prisma).tagAtualizar(1, { cor: '#123456' });
        expect(prisma.tag.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { cor: '#123456' } });
    });

    it('atualizar ou desativar tag inexistente lança NotFound', async () => {
        const prisma = criarPrisma();
        prisma.tag.findUnique.mockResolvedValue(null);
        await expect(servico(prisma).tagAtualizar(9, { cor: '#123456' })).rejects.toBeInstanceOf(NotFoundException);
        await expect(servico(prisma).tagDeletar(9)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('desativar não apaga: só marca como inativa', async () => {
        const prisma = criarPrisma();
        await expect(servico(prisma).tagDeletar(1)).resolves.toEqual({ id: 1 });
        expect(prisma.tag.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { ativo: false } });
    });
});
