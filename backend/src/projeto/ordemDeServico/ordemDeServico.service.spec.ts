import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { hojeNoEscritorio } from '../../utils/datas.js';
import { filtroDaOS, LIMITE_PAINEL, OrdemDeServicoService } from './ordemDeServico.service.js';

const RESPONSAVEL = '00000000-0000-4000-8000-000000000001';
const REVISOR = '00000000-0000-4000-8000-000000000002';
const OUTRO = '00000000-0000-4000-8000-000000000003';

const CATEGORIA_POR_ID: Record<number, string> = { 1: 'A_FAZER', 2: 'EM_ANDAMENTO', 3: 'EM_REVISAO', 4: 'CONCLUIDA', 5: 'CONCLUIDA' };
const ID = { A_FAZER: 1, EM_ANDAMENTO: 2, EM_REVISAO: 3, CONCLUIDA: 4, ENTREGUE: 5 };
const situacao = (id: number) => ({ id, nome: `S${id}`, ativo: true, categoria: { codigo: CATEGORIA_POR_ID[id] } });

const osCom = (situacaoId: number | null, extra: object = {}) => ({
    id: 5,
    projetoId: 1,
    clienteId: 1,
    imovelId: 10,
    responsavelId: RESPONSAVEL,
    revisorId: REVISOR,
    situacaoId,
    situacao: situacaoId ? situacao(situacaoId) : null,
    dataPrazo: new Date('2026-12-31'),
    dataInicio: null,
    dataFinalizacao: null,
    linhaDoTempo: null,
    ativo: true,
    exigeDocumento: false,
    // Documento 70 de saída, anexado pelo responsável (ADR 014)
    documentos: [{ documentoId: 70, categoria: { codigo: 'SAIDA' } }],
    ...extra,
});

const CATEGORIA_DOC: Record<string, number> = { ENTRADA: 1, SAIDA: 2, REVISAO: 3 };

const criarPrisma = (os: unknown = osCom(ID.EM_ANDAMENTO), podeEditar = false) => {
    const prisma = {
        ordemDeServico: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([]),
            findUnique: vi.fn().mockResolvedValue(os),
            create: vi.fn().mockResolvedValue({ id: 5 }),
            update: vi.fn().mockResolvedValue({ id: 5 }),
            groupBy: vi.fn().mockResolvedValue([]),
        },
        categoriaDocumentoOS: { findUnique: vi.fn().mockImplementation(({ where }) => Promise.resolve({ id: CATEGORIA_DOC[where.codigo] })) },
        documento: { create: vi.fn().mockResolvedValue({ id: 71 }) },
        documentoOS: { create: vi.fn(), update: vi.fn() },
        tag: { findMany: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: number) => ({ id })))) },
        oSTag: {
            deleteMany: vi.fn(),
            findMany: vi.fn().mockResolvedValue([{ tagId: 1 }]),
            createMany: vi.fn(),
        },
        categoriaSituacao: { findMany: vi.fn().mockResolvedValue([]) },
        projeto: { findFirst: vi.fn().mockResolvedValue({ id: 1, contrato: { clienteId: 1, imoveis: [{ imovelId: 10 }] } }) },
        situacao: { findFirst: vi.fn().mockImplementation(({ where }) => Promise.resolve(situacao(where.id))) },
        // Serve à validação de usuário e ao cargoPermite (regra por registro)
        usuario: {
            findUnique: vi.fn().mockResolvedValue({
                ativo: true,
                cargo: { nome: 'ARQUITETO', ativo: true, permissoes: podeEditar ? [{ editar: true }] : [] },
            }),
        },
        tipoServico: { findMany: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: number) => ({ id })))) },
        servico: {
            findMany: vi.fn().mockResolvedValue([{ tipoServicoId: 8 }]),
            updateMany: vi.fn(),
            update: vi.fn(),
            createMany: vi.fn(),
        },
        // Etapa 12 da linha do tempo: do projeto 1
        linhaDoTempo: {
            findFirst: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id === 12 ? { projetoId: 1 } : where.id === 13 ? { projetoId: 2 } : null)),
        },
        historicoSituacaoOS: { create: vi.fn() },
        cliente: { findUnique: vi.fn().mockResolvedValue({ id: 1, ativo: true }) },
        // Imóvel 10, vinculado só ao cliente 1: responde ao filtro do vínculo como o banco
        imovel: {
            findFirst: vi.fn().mockImplementation(({ select }) =>
                Promise.resolve({ clientes: select.clientes.where.clienteId === 1 ? [{ clienteId: 1 }] : [] })),
        },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new OrdemDeServicoService(prisma as never);

const nova = {
    projetoId: 1,
    responsavelId: RESPONSAVEL,
    revisorId: REVISOR,
    titulo: 'Projeto elétrico',
    dataPrazo: '2026-12-31',
    servicos: [{ tipoServicoId: 8 }],
};

describe('OrdemDeServicoService', () => {
    describe('cadastro no projeto', () => {
        it('cliente e imóvel vêm do contrato do projeto', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoCadastrar({ ...nova, dataInicio: '2026-11-10' });

            const { data } = prisma.ordemDeServico.create.mock.calls[0][0];
            expect(data).toMatchObject({ projetoId: 1, clienteId: 1, imovelId: 10, linhaDoTempoId: null, dataInicio: new Date('2026-11-10') });
        });

        it('ADR 013: a OS nasce numa etapa da linha do tempo do mesmo projeto', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoCadastrar({ ...nova, linhaDoTempoId: 12 });
            expect(prisma.ordemDeServico.create.mock.calls[0][0].data.linhaDoTempoId).toBe(12);
        });

        it('ADR 013: recusa etapa de outro projeto ou inexistente', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoCadastrar({ ...nova, linhaDoTempoId: 13 })).rejects.toBeInstanceOf(BadRequestException);
            await expect(servico(prisma).ordemDeServicoCadastrar({ ...nova, linhaDoTempoId: 99 })).rejects.toBeInstanceOf(NotFoundException);
            expect(prisma.ordemDeServico.create).not.toHaveBeenCalled();
        });

        it('recusa projeto inexistente ou inativo', async () => {
            const prisma = criarPrisma();
            prisma.projeto.findFirst.mockResolvedValue(null);
            await expect(servico(prisma).ordemDeServicoCadastrar(nova)).rejects.toBeInstanceOf(NotFoundException);
            expect(prisma.ordemDeServico.create).not.toHaveBeenCalled();
        });

        it('regra 7: a OS não nasce concluída', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoCadastrar({ ...nova, situacaoId: ID.CONCLUIDA }))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('regra 5: datas manuais, só recusa início depois do prazo', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoCadastrar({ ...nova, dataInicio: '2027-01-02' }))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('recusa responsável desativado', async () => {
            const prisma = criarPrisma();
            prisma.usuario.findUnique.mockResolvedValue({ ativo: false });
            await expect(servico(prisma).ordemDeServicoCadastrar(nova)).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('edição', () => {
        it('a situação não muda pelo PUT da OS', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoAtualizar(5, { situacaoId: ID.EM_REVISAO }))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('OS de projeto não troca cliente nem imóvel', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoAtualizar(5, { imovelId: 11 })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('o formulário completo, com os mesmos vínculos, é aceito', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoAtualizar(5, { ...nova, clienteId: 1, imovelId: 10, situacaoId: ID.EM_ANDAMENTO, titulo: 'Novo' });
            expect(prisma.ordemDeServico.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ titulo: 'Novo' }) }));
        });

        it('ADR 013: muda a OS de etapa e tira a OS da etapa com null', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoAtualizar(5, { linhaDoTempoId: 12 });
            expect(prisma.ordemDeServico.update.mock.calls[0][0].data.linhaDoTempoId).toBe(12);
            await servico(prisma).ordemDeServicoAtualizar(5, { linhaDoTempoId: null });
            expect(prisma.ordemDeServico.update.mock.calls[1][0].data.linhaDoTempoId).toBeNull();
        });

        it('ADR 013: OS antiga, sem projeto, não fica numa etapa', async () => {
            const prisma = criarPrisma(osCom(null, { projetoId: null, clienteId: 9, imovelId: null }));
            await expect(servico(prisma).ordemDeServicoAtualizar(5, { linhaDoTempoId: 12 })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('OS antiga, sem projeto, entra num projeto e herda cliente e imóvel do contrato', async () => {
            const prisma = criarPrisma(osCom(null, { projetoId: null, clienteId: 9, imovelId: null }));
            await servico(prisma).ordemDeServicoAtualizar(5, { projetoId: 1 });
            const { data } = prisma.ordemDeServico.update.mock.calls[0][0];
            expect(data).toMatchObject({ projetoId: 1, clienteId: 1, imovelId: 10 });
        });
    });

    describe('situação (regras 6 e 7)', () => {
        it('o responsável manda para revisão, e a mudança vai para o histórico', async () => {
            const prisma = criarPrisma(osCom(ID.EM_ANDAMENTO));
            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_REVISAO }, RESPONSAVEL);

            expect(prisma.ordemDeServico.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { situacaoId: ID.EM_REVISAO } });
            expect(prisma.historicoSituacaoOS.create).toHaveBeenCalledWith({
                data: { ordemDeServicoId: 5, situacaoAnteriorId: ID.EM_ANDAMENTO, situacaoNovaId: ID.EM_REVISAO, usuarioId: RESPONSAVEL, ressalva: null },
            });
        });

        it('quem está fora da OS e não tem Editar em OS é recusado', async () => {
            const prisma = criarPrisma(osCom(ID.EM_ANDAMENTO));
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_REVISAO }, OUTRO))
                .rejects.toBeInstanceOf(ForbiddenException);
        });

        it('quem tem Editar em OS muda a situação mesmo fora dela', async () => {
            const prisma = criarPrisma(osCom(ID.EM_ANDAMENTO), true);
            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_REVISAO }, OUTRO);
            expect(prisma.historicoSituacaoOS.create).toHaveBeenCalled();
        });

        it('só o revisor conclui, mesmo quem tem Editar em OS', async () => {
            const prisma = criarPrisma(osCom(ID.EM_REVISAO), true);
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ForbiddenException);
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, OUTRO))
                .rejects.toBeInstanceOf(ForbiddenException);
        });

        it('o revisor só conclui a partir de Em revisão', async () => {
            const prisma = criarPrisma(osCom(ID.EM_ANDAMENTO));
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, REVISOR))
                .rejects.toBeInstanceOf(ConflictException);
        });

        it('ADR 014: com a trava do ADMIN, a OS sem documento não conclui', async () => {
            const prisma = criarPrisma(osCom(ID.EM_REVISAO, { exigeDocumento: true, documentos: [] }));
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, REVISOR))
                .rejects.toBeInstanceOf(ConflictException);
            expect(prisma.ordemDeServico.update).not.toHaveBeenCalled();
        });

        it('ADR 014: com a trava, qualquer documento anexado libera a conclusão', async () => {
            const prisma = criarPrisma(osCom(ID.EM_REVISAO, { exigeDocumento: true, documentos: [{ documentoId: 70, categoria: { codigo: 'ENTRADA' } }] }));
            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, REVISOR);
            expect(prisma.ordemDeServico.update.mock.calls[0][0].data.situacaoId).toBe(ID.CONCLUIDA);
        });

        it('o revisor conclui da revisão, e a data de finalização é gravada', async () => {
            const prisma = criarPrisma(osCom(ID.EM_REVISAO));
            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.CONCLUIDA }, REVISOR);

            const { data } = prisma.ordemDeServico.update.mock.calls[0][0];
            expect(data.situacaoId).toBe(ID.CONCLUIDA);
            expect(data.dataFinalizacao).toBeInstanceOf(Date);
        });

        it('devolver da revisão para Em andamento exige ressalva, que vai para o histórico', async () => {
            const prisma = criarPrisma(osCom(ID.EM_REVISAO));
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_ANDAMENTO, ressalva: '  ' }, REVISOR))
                .rejects.toBeInstanceOf(BadRequestException);

            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_ANDAMENTO, ressalva: 'Falta a cobertura.' }, REVISOR);
            expect(prisma.historicoSituacaoOS.create.mock.calls[0][0].data.ressalva).toBe('Falta a cobertura.');
        });

        it('só o revisor reabre uma OS concluída, e a data de finalização é limpa', async () => {
            const prisma = criarPrisma(osCom(ID.CONCLUIDA, { dataFinalizacao: new Date('2026-11-09') }), true);
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_ANDAMENTO }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ForbiddenException);

            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_ANDAMENTO }, REVISOR);
            expect(prisma.ordemDeServico.update.mock.calls[0][0].data).toEqual({ situacaoId: ID.EM_ANDAMENTO, dataFinalizacao: null });
        });

        it('o revisor troca entre situações concluídas sem perder a data de finalização', async () => {
            const prisma = criarPrisma(osCom(ID.CONCLUIDA, { dataFinalizacao: new Date('2026-11-09') }));
            await servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.ENTREGUE }, REVISOR);
            expect(prisma.ordemDeServico.update.mock.calls[0][0].data).toEqual({ situacaoId: ID.ENTREGUE });
        });

        it('recusa mudar para a mesma situação', async () => {
            const prisma = criarPrisma(osCom(ID.EM_ANDAMENTO));
            await expect(servico(prisma).ordemDeServicoAlterarSituacao(5, { situacaoId: ID.EM_ANDAMENTO }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ConflictException);
        });
    });

    describe('documentos da OS (ADR 014)', () => {
        it('anexa um documento de saída com a categoria e quem anexou', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoCadastrarDocumento(5, { descricao: ' Planta ', localizado: 'C:/x.pdf', categoria: 'SAIDA' }, RESPONSAVEL);

            expect(prisma.documento.create).toHaveBeenCalledWith({ data: { descricao: 'Planta', localizado: 'C:/x.pdf' }, select: { id: true } });
            expect(prisma.documentoOS.create).toHaveBeenCalledWith({
                data: { ordemDeServicoId: 5, documentoId: 71, categoriaId: CATEGORIA_DOC.SAIDA, enviadoPorId: RESPONSAVEL },
            });
        });

        it('documento de revisão só pelo revisor', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoCadastrarDocumento(5, { descricao: 'X', localizado: 'C:/x.pdf', categoria: 'REVISAO' }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ForbiddenException);
            await servico(prisma).ordemDeServicoCadastrarDocumento(5, { descricao: 'X', localizado: 'C:/x.pdf', categoria: 'REVISAO' }, REVISOR);
            expect(prisma.documentoOS.create.mock.calls[0][0].data.categoriaId).toBe(CATEGORIA_DOC.REVISAO);
        });

        it('o revisor devolve o mesmo documento como revisão, com a observação', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoDevolverDocumento(5, 70, { observacao: ' Corrigir cotas ' }, REVISOR);
            expect(prisma.documentoOS.update).toHaveBeenCalledWith({
                where: { ordemDeServicoId_documentoId: { ordemDeServicoId: 5, documentoId: 70 } },
                data: { categoriaId: CATEGORIA_DOC.REVISAO, observacao: 'Corrigir cotas' },
            });
        });

        it('devolução: só o revisor, documento da OS e que ainda não está em revisão', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoDevolverDocumento(5, 70, {}, RESPONSAVEL)).rejects.toBeInstanceOf(ForbiddenException);
            await expect(servico(prisma).ordemDeServicoDevolverDocumento(5, 99, {}, REVISOR)).rejects.toBeInstanceOf(NotFoundException);

            const emRevisao = criarPrisma(osCom(ID.EM_ANDAMENTO, { documentos: [{ documentoId: 70, categoria: { codigo: 'REVISAO' } }] }));
            await expect(servico(emRevisao).ordemDeServicoDevolverDocumento(5, 70, {}, REVISOR)).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.documentoOS.update).not.toHaveBeenCalled();
        });

        it('só o ADMIN cria a OS com a trava ou muda a trava; repetir o valor atual não exige ADMIN', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoCadastrar({ ...nova, exigeDocumento: true }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ForbiddenException);
            await expect(servico(prisma).ordemDeServicoAtualizar(5, { exigeDocumento: true }, RESPONSAVEL))
                .rejects.toBeInstanceOf(ForbiddenException);
            await servico(prisma).ordemDeServicoAtualizar(5, { exigeDocumento: false, titulo: 'Novo' }, RESPONSAVEL);
            expect(prisma.ordemDeServico.update.mock.calls[0][0].data).not.toHaveProperty('exigeDocumento');

            prisma.usuario.findUnique.mockResolvedValue({ ativo: true, cargo: { nome: 'ADMIN', ativo: true, permissoes: [] } });
            await servico(prisma).ordemDeServicoAtualizar(5, { exigeDocumento: true }, RESPONSAVEL);
            expect(prisma.ordemDeServico.update.mock.calls[1][0].data.exigeDocumento).toBe(true);
        });
    });

    describe('filtros das visões', () => {
        it('sem filtros, só as OS ativas', () => {
            expect(filtroDaOS({})).toEqual({ ativo: true });
        });

        it('usuário sem papel casa responsável ou revisor; com papel, só um deles', () => {
            expect(filtroDaOS({ usuarioId: OUTRO }).AND).toEqual([{ OR: [{ responsavelId: OUTRO }, { revisorId: OUTRO }] }]);
            expect(filtroDaOS({ usuarioId: OUTRO, papel: 'revisor' }).AND).toEqual([{ revisorId: OUTRO }]);
            expect(filtroDaOS({ papel: 'revisor' })).toEqual({ ativo: true });
        });

        it('situações, categorias e tags aceitam qualquer um dos valores, e os critérios se somam', () => {
            const where = filtroDaOS({ projetoId: 3, situacaoIds: [1, 2], categorias: ['EM_REVISAO'], tagIds: [7] });
            expect(where).toMatchObject({ ativo: true, projetoId: 3 });
            expect(where.AND).toEqual([
                { situacaoId: { in: [1, 2] } },
                { situacao: { categoria: { codigo: { in: ['EM_REVISAO'] } } } },
                { tags: { some: { tagId: { in: [7] }, tag: { ativo: true } } } },
            ]);
        });

        it('período: a faixa início → prazo cruza o período; sem início, vale o dia do prazo', () => {
            const where = filtroDaOS({ de: '2026-11-01', ate: '2026-11-30' });
            const ate = new Date('2026-11-30');
            expect(where.AND).toEqual([
                { dataPrazo: { gte: new Date('2026-11-01') } },
                { OR: [{ dataInicio: { lte: ate } }, { dataInicio: null, dataPrazo: { lte: ate } }] },
            ]);
        });

        it('abertas: fora da categoria Concluída, incluindo as sem situação', () => {
            expect(filtroDaOS({ abertas: true }).AND).toEqual([
                { OR: [{ situacaoId: null }, { situacao: { categoria: { codigo: { not: 'CONCLUIDA' } } } }] },
            ]);
        });

        it('recusa período invertido', () => {
            expect(() => filtroDaOS({ de: '2026-12-01', ate: '2026-11-01' })).toThrow(BadRequestException);
        });

        it('a lista usa os filtros e desempata pelo id', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoBuscarTodos(2, 50, { projetoId: 3 });
            expect(prisma.ordemDeServico.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: { ativo: true, projetoId: 3 },
                skip: 50,
                take: 50,
                orderBy: [{ dataPrazo: 'asc' }, { id: 'asc' }],
            }));
        });
    });

    describe('tags da OS', () => {
        it('o responsável troca as tags: sai a que não veio e entra a nova', async () => {
            const prisma = criarPrisma();
            await servico(prisma).ordemDeServicoAlterarTags(5, { tagIds: [1, 3, 3] }, RESPONSAVEL);

            expect(prisma.oSTag.deleteMany).toHaveBeenCalledWith({ where: { osId: 5, tagId: { notIn: [1, 3] }, tag: { ativo: true } } });
            expect(prisma.oSTag.createMany).toHaveBeenCalledWith({ data: [{ osId: 5, tagId: 3 }] });
        });

        it('lista vazia tira todas as tags ativas', async () => {
            const prisma = criarPrisma();
            prisma.oSTag.findMany.mockResolvedValue([]);
            await servico(prisma).ordemDeServicoAlterarTags(5, { tagIds: [] }, REVISOR);
            expect(prisma.oSTag.deleteMany).toHaveBeenCalledWith({ where: { osId: 5, tagId: { notIn: [] }, tag: { ativo: true } } });
            expect(prisma.oSTag.createMany).not.toHaveBeenCalled();
        });

        it('recusa tag inexistente ou inativa', async () => {
            const prisma = criarPrisma();
            prisma.tag.findMany.mockResolvedValue([{ id: 1 }]);
            await expect(servico(prisma).ordemDeServicoAlterarTags(5, { tagIds: [1, 9] }, RESPONSAVEL))
                .rejects.toBeInstanceOf(NotFoundException);
            expect(prisma.oSTag.deleteMany).not.toHaveBeenCalled();
        });

        it('quem está fora da OS e não tem Editar em OS é recusado', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).ordemDeServicoAlterarTags(5, { tagIds: [1] }, OUTRO))
                .rejects.toBeInstanceOf(ForbiddenException);
        });
    });

    describe('painel de prazos', () => {
        const DIA = 86_400_000;

        it('agrupa as OS abertas pelo prazo: atrasadas, hoje e próximos 7 dias', async () => {
            const prisma = criarPrisma();
            const hoje = hojeNoEscritorio();
            const painel = await servico(prisma).ordemDeServicoBuscarPrazos({ usuarioId: RESPONSAVEL, de: '2026-01-01' });

            const prazos = prisma.ordemDeServico.findMany.mock.calls.map(([args]) => args.where.AND[1].dataPrazo);
            expect(prazos).toEqual([
                { lt: hoje },
                { equals: hoje },
                { gt: hoje, lte: new Date(hoje.getTime() + 7 * DIA) },
            ]);
            const [args] = prisma.ordemDeServico.findMany.mock.calls[0];
            // O período não se aplica ao painel; Concluída fica de fora
            expect(args.where.AND[0]).toEqual(filtroDaOS({ usuarioId: RESPONSAVEL, abertas: true }));
            expect(args.take).toBe(LIMITE_PAINEL);
            expect(painel.hoje).toBe(hoje.toISOString().slice(0, 10));
            expect(painel.atrasadas).toEqual({ total: 1, ordens: [] });
        });

        it('soma as OS de cada categoria pelas situações dela, e conta as sem situação à parte', async () => {
            const prisma = criarPrisma();
            prisma.ordemDeServico.groupBy.mockResolvedValue([
                { situacaoId: 1, _count: { _all: 2 } },
                { situacaoId: 4, _count: { _all: 3 } },
                { situacaoId: 5, _count: { _all: 1 } },
                { situacaoId: null, _count: { _all: 4 } },
            ]);
            prisma.categoriaSituacao.findMany.mockResolvedValue([
                { codigo: 'A_FAZER', nome: 'A fazer', situacoes: [{ id: 1 }] },
                { codigo: 'EM_REVISAO', nome: 'Em revisão', situacoes: [] },
                { codigo: 'CONCLUIDA', nome: 'Concluída', situacoes: [{ id: 4 }, { id: 5 }] },
            ]);
            const painel = await servico(prisma).ordemDeServicoBuscarPrazos();
            expect(painel.porCategoria).toEqual([
                { codigo: 'A_FAZER', nome: 'A fazer', total: 2 },
                { codigo: 'EM_REVISAO', nome: 'Em revisão', total: 0 },
                { codigo: 'CONCLUIDA', nome: 'Concluída', total: 4 },
            ]);
            expect(painel.semSituacao).toBe(4);
        });
    });
});
