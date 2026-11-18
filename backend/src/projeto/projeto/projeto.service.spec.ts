import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProjetoService } from './projeto.service.js';

/** Tipo marcado no contrato, com os pais no catálogo (ADR 012) */
const tipo = (id: number, titulo: string, paisIds: number[] = []) => ({
    tipoServico: { id, titulo, referentes: paisIds.map(servicoPaiId => ({ servicoPaiId })) },
});

const contratoCom = (codigo = 'ASSINADO', extra: object = {}) => ({
    id: 7,
    titulo: 'Reforma',
    clienteId: 1,
    imovelId: 10,
    situacao: { codigo },
    projeto: null,
    // Marcados no checklist: dois pais com filhos marcados (11 é filho dos dois) e um tipo sem filhos
    tiposServico: [
        tipo(2, 'Projeto Hidráulico'),
        tipo(1, 'Projeto Arquitetônico'),
        tipo(12, 'Executivo', [1]),
        tipo(11, 'Anteprojeto', [1, 3]),
        tipo(3, 'Regularização'),
    ],
    ...extra,
});

const criarPrisma = (contrato: unknown = contratoCom()) => {
    const prisma = {
        contrato: { findFirst: vi.fn().mockResolvedValue(contrato) },
        projeto: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([]),
            findFirst: vi.fn().mockResolvedValue({ id: 3, _count: { ordensDeServico: 0 } }),
            create: vi.fn().mockResolvedValue({ id: 3 }),
            update: vi.fn(),
        },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const criarOs = () => ({ ordemDeServicoCriarNoProjeto: vi.fn().mockResolvedValue(50) });

const servico = (prisma: ReturnType<typeof criarPrisma>, os = criarOs()) => new ProjetoService(prisma as never, os as never);

const ordem = {
    titulo: 'Anteprojeto',
    responsavelId: '00000000-0000-4000-8000-000000000001',
    revisorId: '00000000-0000-4000-8000-000000000002',
    dataPrazo: '2026-12-31',
    servicos: [{ tipoServicoId: 11 }],
};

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

    describe('sugestão de OS (regra 3)', () => {
        it('uma OS por filho marcado; pai com filho marcado só agrupa; filho de dois pais aparece uma vez', async () => {
            const { ordens } = await servico(criarPrisma()).projetoBuscarSugestao(7);

            expect(ordens).toEqual([
                { titulo: 'Anteprojeto', tipoServicoId: 11, tipoPai: { id: 1, titulo: 'Projeto Arquitetônico' } },
                { titulo: 'Executivo', tipoServicoId: 12, tipoPai: { id: 1, titulo: 'Projeto Arquitetônico' } },
                { titulo: 'Projeto Hidráulico', tipoServicoId: 2, tipoPai: null },
            ]);
        });

        it('pai marcado sem filho marcado e filho marcado sem o pai sugerem eles mesmos', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO', {
                tiposServico: [tipo(1, 'Projeto Arquitetônico'), tipo(20, 'Layout Humanizado', [5])],
            }));
            const { ordens } = await servico(prisma).projetoBuscarSugestao(7);

            expect(ordens).toEqual([
                { titulo: 'Layout Humanizado', tipoServicoId: 20, tipoPai: null },
                { titulo: 'Projeto Arquitetônico', tipoServicoId: 1, tipoPai: null },
            ]);
        });

        it('regra 2: contrato não assinado não tem sugestão', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA'));
            await expect(servico(prisma).projetoBuscarSugestao(7)).rejects.toBeInstanceOf(ConflictException);
        });

        it('contrato inexistente', async () => {
            await expect(servico(criarPrisma(null)).projetoBuscarSugestao(7)).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('cadastro (regra 2)', () => {
        it('cria o projeto e cada OS confirmada com o cliente e o imóvel do contrato', async () => {
            const prisma = criarPrisma();
            const os = criarOs();
            await servico(prisma, os).projetoCadastrar({ contratoId: 7, titulo: 'Reforma', ordens: [ordem, { ...ordem, titulo: 'Executivo' }] });

            expect(prisma.projeto.create).toHaveBeenCalledWith(expect.objectContaining({ data: { contratoId: 7, titulo: 'Reforma', observacao: undefined } }));
            expect(os.ordemDeServicoCriarNoProjeto).toHaveBeenCalledTimes(2);
            expect(os.ordemDeServicoCriarNoProjeto.mock.calls[0][1]).toEqual({ id: 3, contrato: { clienteId: 1, imovelId: 10 } });
        });

        it('recusa contrato não assinado', async () => {
            const prisma = criarPrisma(contratoCom('RASCUNHO'));
            await expect(servico(prisma).projetoCadastrar({ contratoId: 7, titulo: 'X', ordens: [] })).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.projeto.create).not.toHaveBeenCalled();
        });

        it('um contrato tem no máximo um projeto', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO', { projeto: { id: 2 } }));
            await expect(servico(prisma).projetoCadastrar({ contratoId: 7, titulo: 'X', ordens: [] })).rejects.toBeInstanceOf(ConflictException);
        });

        it('cadastro simultâneo: o contratoId único vira Conflict', async () => {
            const prisma = criarPrisma();
            prisma.projeto.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('único', { code: 'P2002', clientVersion: 'x' }));
            await expect(servico(prisma).projetoCadastrar({ contratoId: 7, titulo: 'X', ordens: [] })).rejects.toBeInstanceOf(ConflictException);
        });
    });

    it('projetoDeletar recusa projeto com OS ativas e desativa o vazio', async () => {
        const prisma = criarPrisma();
        prisma.projeto.findFirst.mockResolvedValueOnce({ id: 3, _count: { ordensDeServico: 2 } });
        await expect(servico(prisma).projetoDeletar(3)).rejects.toBeInstanceOf(ConflictException);

        await servico(prisma).projetoDeletar(3);
        expect(prisma.projeto.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { ativo: false } });
    });
});
