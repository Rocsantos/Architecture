import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { copiarTemplates, criarProjetoDoContrato } from './copiaTemplates.js';
import { LinhaDoTempoService } from './linhaDoTempo.service.js';

/** Template: etapas 1 (fase 7) e 2 (fase 8) do tipo 4, etapa 3 (fase 7) do tipo 5, com setas 1→2 e 2→3 */
const ETAPAS = [
    { id: 1, tipoServicoId: 4, faseId: 7, titulo: 'Briefing', descricao: null },
    { id: 2, tipoServicoId: 4, faseId: 8, titulo: 'Estudo', descricao: 'x' },
    { id: 3, tipoServicoId: 5, faseId: 7, titulo: 'Modelagem 3D', descricao: null },
];

const criarPrisma = (existentes: object[] = []) => {
    let proximoId = 100;
    const prisma = {
        etapa: { findMany: vi.fn().mockResolvedValue(ETAPAS) },
        etapaConexao: { findMany: vi.fn().mockResolvedValue([{ origemId: 1, destinoId: 2 }, { origemId: 2, destinoId: 3 }]) },
        projeto: {
            create: vi.fn().mockResolvedValue({ id: 9 }),
            findFirst: vi.fn().mockResolvedValue({
                id: 9,
                contrato: { imoveis: [{ imovelId: 20, ordem: 1, imovel: { id: 20 }, tiposServico: [{ tipoServicoId: 4 }, { tipoServicoId: 5 }] }] },
            }),
        },
        linhaDoTempo: {
            findMany: vi.fn().mockImplementation(({ select }) => Promise.resolve(select ? existentes : [])),
            findFirst: vi.fn().mockResolvedValue({ id: 50, projetoId: 9, tipoServicoId: 4, ordensDeServico: [] }),
            create: vi.fn().mockImplementation(() => Promise.resolve({ id: proximoId++ })),
            update: vi.fn().mockReturnValue('atualizacao'),
            count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)),
            aggregate: vi.fn().mockResolvedValue({ _max: { ordem: 4 } }),
        },
        linhaDoTempoConexao: {
            findMany: vi.fn().mockResolvedValue([]),
            createMany: vi.fn(),
            deleteMany: vi.fn().mockReturnValue('limpeza'),
        },
        fase: {
            count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)),
            findMany: vi.fn().mockResolvedValue([]),
        },
        tipoServico: { findFirst: vi.fn().mockResolvedValue({ id: 4 }) },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((arg: unknown) => (typeof arg === 'function' ? arg(prisma) : Promise.resolve(arg)));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new LinhaDoTempoService(prisma as never);

/** Um imóvel do contrato com os tipos marcados para ele (ADR 016) */
const imovel = (imovelId: number, tipoServicoIds: number[]) => ({ imovelId, tipoServicoIds });

describe('cópia dos templates (ADRs 013 e 016)', () => {
    it('copia as etapas dos tipos com fase, ordem, imóvel e tipo de origem, e as setas entre elas', async () => {
        const prisma = criarPrisma();
        const copiadas = await copiarTemplates(prisma as never, 9, [imovel(20, [4, 5, 4])]);

        expect(copiadas).toBe(3);
        expect(prisma.etapa.findMany.mock.calls[0][0].where).toEqual({ ativo: true, tipoServicoId: { in: [4, 5] } });
        const criadas = prisma.linhaDoTempo.create.mock.calls.map(([{ data }]) => data);
        expect(criadas).toEqual([
            { projetoId: 9, imovelId: 20, etapaId: 1, tipoServicoId: 4, faseId: 7, titulo: 'Briefing', descricao: null, ordem: 1 },
            { projetoId: 9, imovelId: 20, etapaId: 2, tipoServicoId: 4, faseId: 8, titulo: 'Estudo', descricao: 'x', ordem: 1 },
            // O filho entra na mesma coluna do pai, depois dele
            { projetoId: 9, imovelId: 20, etapaId: 3, tipoServicoId: 5, faseId: 7, titulo: 'Modelagem 3D', descricao: null, ordem: 2 },
        ]);
        expect(prisma.linhaDoTempoConexao.createMany).toHaveBeenCalledWith({
            data: [{ origemId: 100, destinoId: 101 }, { origemId: 101, destinoId: 102 }],
            skipDuplicates: true,
        });
    });

    it('pula a etapa que o projeto já tem e põe as novas no fim da coluna', async () => {
        const prisma = criarPrisma([{ id: 60, etapaId: 1, imovelId: 20, faseId: 7, ordem: 5, ativo: true }]);
        const copiadas = await copiarTemplates(prisma as never, 9, [imovel(20, [4, 5])]);

        expect(copiadas).toBe(2);
        const criadas = prisma.linhaDoTempo.create.mock.calls.map(([{ data }]) => data);
        expect(criadas.map(c => [c.etapaId, c.ordem])).toEqual([[2, 1], [3, 6]]);
        // A seta 1→2 usa o item que já existia
        expect(prisma.linhaDoTempoConexao.createMany.mock.calls[0][0].data).toContainEqual({ origemId: 60, destinoId: 100 });
    });

    it('etapa removida do projeto não volta ao copiar de novo', async () => {
        const prisma = criarPrisma([{ id: 60, etapaId: 1, imovelId: 20, faseId: 7, ordem: 1, ativo: false }]);
        await copiarTemplates(prisma as never, 9, [imovel(20, [4])]);
        expect(prisma.linhaDoTempo.create.mock.calls.map(([{ data }]) => data.etapaId)).not.toContain(1);
    });

    it('ADR 016: copia o template uma vez por imóvel, com as setas dentro de cada cópia', async () => {
        const prisma = criarPrisma();
        prisma.etapaConexao.findMany.mockResolvedValue([{ origemId: 1, destinoId: 2 }]);
        const copiadas = await copiarTemplates(prisma as never, 9, [imovel(20, [4]), imovel(21, [4])]);

        expect(copiadas).toBe(6);
        const criadas = prisma.linhaDoTempo.create.mock.calls.map(([{ data }]) => [data.imovelId, data.etapaId, data.ordem]);
        // A segunda casa entra depois da primeira em cada coluna
        expect(criadas).toEqual([[20, 1, 1], [20, 2, 1], [20, 3, 2], [21, 1, 3], [21, 2, 2], [21, 3, 4]]);
        expect(prisma.linhaDoTempoConexao.createMany.mock.calls.map(([{ data }]) => data)).toEqual([
            [{ origemId: 100, destinoId: 101 }],
            [{ origemId: 103, destinoId: 104 }],
        ]);
    });

    it('ADR 016: a etapa que um imóvel já tem não impede a cópia para outro imóvel', async () => {
        const prisma = criarPrisma([{ id: 60, etapaId: 1, imovelId: 20, faseId: 7, ordem: 1, ativo: true }]);
        await copiarTemplates(prisma as never, 9, [imovel(21, [4])]);
        expect(prisma.linhaDoTempo.create.mock.calls.map(([{ data }]) => data.etapaId)).toContain(1);
    });

    it('regra 2: o projeto do contrato assinado nasce com o título do contrato e a linha do tempo', async () => {
        const prisma = criarPrisma();
        const id = await criarProjetoDoContrato(prisma as never, { id: 7, titulo: 'Reforma', imoveis: [imovel(20, [4, 5])] });

        expect(id).toBe(9);
        expect(prisma.projeto.create).toHaveBeenCalledWith({ data: { contratoId: 7, titulo: 'Reforma' }, select: { id: true } });
        expect(prisma.linhaDoTempo.create).toHaveBeenCalledTimes(3);
    });
});

describe('LinhaDoTempoService', () => {
    it('etapa feita à mão entra no fim da coluna', async () => {
        const prisma = criarPrisma();
        await servico(prisma).linhaDoTempoCadastrar(9, { tipoServicoId: 4, faseId: 7, titulo: ' Ajustes ' });
        expect(prisma.linhaDoTempo.create.mock.calls[0][0].data).toMatchObject({ projetoId: 9, faseId: 7, titulo: 'Ajustes', ordem: 5 });
    });

    it('recusa fase inativa e projeto inexistente', async () => {
        const prisma = criarPrisma();
        prisma.fase.count.mockResolvedValue(0);
        await expect(servico(prisma).linhaDoTempoCadastrar(9, { tipoServicoId: 4, faseId: 99, titulo: 'X' }))
            .rejects.toBeInstanceOf(BadRequestException);
        prisma.projeto.findFirst.mockResolvedValue(null);
        await expect(servico(prisma).linhaDoTempoBuscarPorProjeto(9)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('concluir grava a data de hoje e reabrir limpa', async () => {
        const prisma = criarPrisma();
        await servico(prisma).linhaDoTempoAtualizar(9, 50, { concluida: true });
        expect(prisma.linhaDoTempo.update.mock.calls[0][0].data.dataConclusao).toBeInstanceOf(Date);
        await servico(prisma).linhaDoTempoAtualizar(9, 50, { concluida: false });
        expect(prisma.linhaDoTempo.update.mock.calls[1][0].data).toEqual({ dataConclusao: null });
    });

    it('etapa com OS ativa não sai; sem OS, é desativada e perde as setas', async () => {
        const prisma = criarPrisma();
        prisma.linhaDoTempo.findFirst.mockResolvedValueOnce({ id: 50, projetoId: 9, ordensDeServico: [{ id: 5 }] });
        await expect(servico(prisma).linhaDoTempoDeletar(9, 50)).rejects.toBeInstanceOf(ConflictException);

        await servico(prisma).linhaDoTempoDeletar(9, 50);
        expect(prisma.linhaDoTempoConexao.deleteMany).toHaveBeenCalledWith({ where: { OR: [{ origemId: 50 }, { destinoId: 50 }] } });
        expect(prisma.linhaDoTempo.update).toHaveBeenCalledWith({ where: { id: 50 }, data: { ativo: false } });
    });

    it('grava o fluxograma: posições e setas entre as etapas enviadas', async () => {
        const prisma = criarPrisma();
        await servico(prisma).linhaDoTempoSalvarFluxo(9, {
            posicoes: [{ id: 50, faseId: 7, ordem: 1 }, { id: 51, faseId: 8, ordem: 1 }],
            conexoes: [{ origemId: 50, destinoId: 51 }],
        });
        expect(prisma.linhaDoTempo.update).toHaveBeenCalledWith({ where: { id: 51 }, data: { faseId: 8, ordem: 1 } });
        expect(prisma.linhaDoTempoConexao.createMany).toHaveBeenCalledWith({ data: [{ origemId: 50, destinoId: 51 }] });
    });

    it('recusa etapa de outro projeto no fluxograma', async () => {
        const prisma = criarPrisma();
        prisma.linhaDoTempo.count.mockResolvedValue(1);
        await expect(servico(prisma).linhaDoTempoSalvarFluxo(9, {
            posicoes: [{ id: 50, faseId: 7, ordem: 1 }, { id: 77, faseId: 7, ordem: 2 }],
            conexoes: [],
        })).rejects.toBeInstanceOf(NotFoundException);
    });

    it('aplicar os templates usa os tipos do contrato do projeto', async () => {
        const prisma = criarPrisma();
        const resultado = await servico(prisma).linhaDoTempoCopiarTemplates(9);
        expect(prisma.etapa.findMany.mock.calls[0][0].where.tipoServicoId).toEqual({ in: [4, 5] });
        expect(resultado.copiadas).toBe(3);
    });
});
