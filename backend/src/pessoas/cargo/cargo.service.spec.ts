import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CARGO_ADMIN } from '../../auth/permissao.guard.js';
import { CargoService } from './cargo.service.js';

const cargoBase = { id: 2, nome: 'SOCIO', ativo: true, permissoes: [], _count: { usuarios: 0 } };

const criarPrisma = (cargo: unknown = cargoBase) => {
    const prisma = {
        cargo: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([cargoBase]),
            findFirst: vi.fn().mockResolvedValue(cargo),
            create: vi.fn().mockResolvedValue(cargoBase),
            update: vi.fn().mockResolvedValue(cargoBase),
        },
        permissao: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([{ id: 1, entidade: 'OS', nome: 'Ordens de Serviço' }]),
        },
        cargoPermissao: { upsert: vi.fn().mockResolvedValue({}) },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new CargoService(prisma as never);

const permissao = { permissaoId: 1, ver: true, criar: false, editar: true, excluir: false };

describe('CargoService', () => {
    it('cargoBuscarTodos pagina e filtra pelo nome, só ativos', async () => {
        const prisma = criarPrisma();
        const resultado = await servico(prisma).cargoBuscarTodos(2, 5, { nome: 'Coord' });

        expect(prisma.cargo.findMany).toHaveBeenCalledWith(expect.objectContaining({
            skip: 5,
            take: 5,
            where: { ativo: true, nome: { contains: 'Coord' } },
        }));
        expect(resultado).toMatchObject({ total: 1, pagina: 2, tamanho: 5 });
    });

    it('cargoBuscarCatalogoPermissoes lista o catálogo na ordem do seed', async () => {
        const prisma = criarPrisma();
        const catalogo = await servico(prisma).cargoBuscarCatalogoPermissoes();
        expect(prisma.permissao.findMany).toHaveBeenCalledWith({ orderBy: { id: 'asc' } });
        expect(catalogo).toHaveLength(1);
    });

    it('recusa permissão fora do catálogo ao cadastrar e ao atualizar', async () => {
        const prisma = criarPrisma();
        prisma.permissao.count.mockResolvedValue(0);
        await expect(servico(prisma).cargoCadastrar({ nome: 'X', permissoes: [permissao] }))
            .rejects.toBeInstanceOf(NotFoundException);
        await expect(servico(prisma).cargoAtualizar(2, { permissoes: [permissao] }))
            .rejects.toBeInstanceOf(NotFoundException);
        expect(prisma.cargo.create).not.toHaveBeenCalled();
        expect(prisma.cargoPermissao.upsert).not.toHaveBeenCalled();
    });

    it('cargoBuscarPorId lança NotFound', async () => {
        await expect(servico(criarPrisma(null)).cargoBuscarPorId(9)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('cargoCadastrar grava o checklist e usa a última linha de uma entidade repetida', async () => {
        const prisma = criarPrisma();
        await servico(prisma).cargoCadastrar({
            nome: 'Coordenador',
            permissoes: [{ ...permissao, editar: false }, permissao],
        });

        const { data } = prisma.cargo.create.mock.calls[0][0];
        expect(data.permissoes.create).toEqual([permissao]);
    });

    it('cargoCadastrar traduz nome repetido em Conflict', async () => {
        const prisma = criarPrisma();
        prisma.cargo.create.mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('único', { code: 'P2002', clientVersion: 'x' }),
        );
        await expect(servico(prisma).cargoCadastrar({ nome: 'SOCIO', permissoes: [] }))
            .rejects.toBeInstanceOf(ConflictException);
    });

    it('cargoAtualizar grava os booleanos em CargoPermissao', async () => {
        const prisma = criarPrisma();
        await servico(prisma).cargoAtualizar(2, { permissoes: [permissao] });

        expect(prisma.cargoPermissao.upsert).toHaveBeenCalledWith({
            where: { cargoId_permissaoId: { cargoId: 2, permissaoId: 1 } },
            update: { ver: true, criar: false, editar: true, excluir: false },
            create: { cargoId: 2, ...permissao },
        });
    });

    it('não edita nem desativa o cargo ADMIN', async () => {
        const prisma = criarPrisma({ ...cargoBase, nome: CARGO_ADMIN });
        await expect(servico(prisma).cargoAtualizar(1, { nome: 'Outro' })).rejects.toBeInstanceOf(ForbiddenException);
        await expect(servico(prisma).cargoDeletar(1)).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.cargo.update).not.toHaveBeenCalled();
    });

    it('cargoDeletar recusa cargo com usuários', async () => {
        const prisma = criarPrisma({ ...cargoBase, _count: { usuarios: 1 } });
        await expect(servico(prisma).cargoDeletar(2)).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.cargo.update).not.toHaveBeenCalled();
    });

    it('cargoDeletar desativa o registro', async () => {
        const prisma = criarPrisma();
        await servico(prisma).cargoDeletar(2);
        expect(prisma.cargo.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { ativo: false } });
    });
});
