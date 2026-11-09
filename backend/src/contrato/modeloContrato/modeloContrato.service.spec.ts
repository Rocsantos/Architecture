import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ModeloContratoService } from './modeloContrato.service.js';

const modeloBase = { id: 3, titulo: 'Residencial', tipoServicoId: 1, texto: '{{cliente.nome}}', padrao: false, ativo: true };

const criarPrisma = (modelo: unknown = modeloBase) => {
    const prisma = {
        modeloContrato: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([modeloBase]),
            findFirst: vi.fn().mockResolvedValue(modelo),
            create: vi.fn().mockResolvedValue(modeloBase),
            update: vi.fn().mockResolvedValue(modeloBase),
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        tipoServico: { findFirst: vi.fn().mockResolvedValue({ id: 1 }) },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new ModeloContratoService(prisma as never);

const novo = { titulo: 'Comercial', tipoServicoId: 1, texto: 'Contratante: {{cliente.nome}}' };

describe('ModeloContratoService', () => {
    it('modeloContratoBuscarTodos pagina, filtra por tipo e título e não traz o texto', async () => {
        const prisma = criarPrisma();
        const resultado = await servico(prisma).modeloContratoBuscarTodos(2, 5, { tipoServicoId: 1, titulo: 'Resid' });

        expect(prisma.modeloContrato.findMany).toHaveBeenCalledWith(expect.objectContaining({
            skip: 5,
            take: 5,
            where: { ativo: true, tipoServicoId: 1, titulo: { contains: 'Resid' } },
            omit: { texto: true },
        }));
        expect(resultado).toMatchObject({ total: 1, pagina: 2, tamanho: 5 });
    });

    it('modeloContratoBuscarPorId lança NotFound', async () => {
        await expect(servico(criarPrisma(null)).modeloContratoBuscarPorId(9)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa campo de mesclagem desconhecido', async () => {
        const prisma = criarPrisma();
        await expect(servico(prisma).modeloContratoCadastrar({ ...novo, texto: '{{cliente.nme}}' }))
            .rejects.toBeInstanceOf(BadRequestException);
        await expect(servico(prisma).modeloContratoAtualizar(3, { texto: '{{x}}' }))
            .rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.modeloContrato.create).not.toHaveBeenCalled();
        expect(prisma.modeloContrato.update).not.toHaveBeenCalled();
    });

    it('recusa tipo de serviço inexistente', async () => {
        const prisma = criarPrisma();
        prisma.tipoServico.findFirst.mockResolvedValue(null);
        await expect(servico(prisma).modeloContratoCadastrar(novo)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('cadastrar como padrão desmarca o padrão anterior do mesmo tipo', async () => {
        const prisma = criarPrisma();
        await servico(prisma).modeloContratoCadastrar({ ...novo, padrao: true });

        expect(prisma.modeloContrato.updateMany).toHaveBeenCalledWith({
            where: { tipoServicoId: 1, padrao: true },
            data: { padrao: false },
        });
        expect(prisma.modeloContrato.create.mock.calls[0][0].data.padrao).toBe(true);
    });

    it('cadastrar sem padrão não mexe nos outros modelos', async () => {
        const prisma = criarPrisma();
        await servico(prisma).modeloContratoCadastrar(novo);
        expect(prisma.modeloContrato.updateMany).not.toHaveBeenCalled();
    });

    it('atualizar um modelo padrão para outro tipo desmarca o padrão do tipo novo, menos ele mesmo', async () => {
        const prisma = criarPrisma({ ...modeloBase, padrao: true });
        await servico(prisma).modeloContratoAtualizar(3, { tipoServicoId: 2 });

        expect(prisma.modeloContrato.updateMany).toHaveBeenCalledWith({
            where: { tipoServicoId: 2, padrao: true, id: { not: 3 } },
            data: { padrao: false },
        });
    });

    it('modeloContratoDeletar desativa e tira o padrão', async () => {
        const prisma = criarPrisma();
        await servico(prisma).modeloContratoDeletar(3);
        expect(prisma.modeloContrato.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { ativo: false, padrao: false } });
    });
});
