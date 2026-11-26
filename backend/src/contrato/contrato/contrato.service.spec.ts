import { BadRequestException, ConflictException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hashDoTexto } from '../mesclagem.js';
import { ContratoService, SITUACAO_CONTRATO } from './contrato.service.js';

type Codigo = keyof typeof SITUACAO_CONTRATO;
const ID_SITUACAO: Record<Codigo, number> = { RASCUNHO: 1, AGUARDANDO_ASSINATURA: 2, ASSINADO: 3 };

const versao = (id: number, numero: number) => ({ id, numero, documentoId: null, documentoAssinadoId: null });

/** Serve tanto ao include da tela quanto ao da mesclagem */
const contratoCom = (codigo: Codigo = 'RASCUNHO', extra: object = {}) => ({
    id: 7,
    titulo: 'Reforma',
    clienteId: 1,
    pjId: null,
    briefingId: null,
    modeloContratoId: 3,
    ativo: true,
    situacao: { id: ID_SITUACAO[codigo], codigo, nome: codigo },
    cliente: {
        email: 'maria@email.com',
        celular: null,
        telefone: null,
        pf: { nome: 'Maria da Silva', cpf: '12345678900', rg: null, estadocivil: null },
    },
    pj: null,
    // Um imóvel, com os tipos marcados para ele (ADR 016)
    imoveis: [{
        imovelId: 10,
        ordem: 1,
        imovel: {
            logradouro: 'Rua A', numero: '1', complemento: null, bairro: 'Centro', cidade: 'Santos', estado: 'SP', cep: '11000000',
            areaTotal: null, areaUtil: null, tipo: { nome: 'Casa' },
            proprietarioPf: null, proprietarioPj: { razaoSocial: 'Imob Ltda', cnpj: '11222333000144' },
            proprietarioMeioContato: { nome: 'WhatsApp' }, proprietarioContato: '13999990000',
        },
        // Elétrico é filho de Projeto no catálogo (ADR 012)
        tiposServico: [
            { tipoServicoId: 2, tipoServico: { id: 2, titulo: 'Elétrico', descricao: 'Instalações', referentes: [{ servicoPaiId: 1 }] } },
            { tipoServicoId: 1, tipoServico: { id: 1, titulo: 'Projeto', descricao: 'Arquitetura', referentes: [] } },
        ],
    }],
    modelo: { id: 3, texto: 'Contratante: {{cliente.nome}}' },
    versoes: [],
    ...extra,
});

const criarPrisma = (contrato: unknown = contratoCom()) => {
    const prisma = {
        contrato: {
            count: vi.fn().mockResolvedValue(1),
            findMany: vi.fn().mockResolvedValue([]),
            findFirst: vi.fn().mockResolvedValue(contrato),
            findUniqueOrThrow: vi.fn().mockResolvedValue(contrato),
            create: vi.fn().mockResolvedValue({ id: 7 }),
            update: vi.fn().mockResolvedValue({ id: 7 }),
        },
        cliente: {
            findFirst: vi.fn().mockResolvedValue({ id: 1 }),
            findUnique: vi.fn().mockResolvedValue({ pfId: 5 }),
        },
        clientePessoaJuridica: { findUnique: vi.fn().mockResolvedValue({ pj: { representanteId: 8 } }) },
        // Imóvel 10, vinculado só ao cliente 1: responde ao filtro do vínculo como o banco
        imovel: {
            findFirst: vi.fn().mockImplementation(({ select }) =>
                Promise.resolve({ clientes: select.clientes.where.clienteId === 1 ? [{ clienteId: 1 }] : [] })),
        },
        modeloContrato: { findFirst: vi.fn().mockResolvedValue({ id: 3 }) },
        tipoServico: { count: vi.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.length)) },
        situacaoContrato: {
            findUnique: vi.fn().mockImplementation(({ where }) => Promise.resolve({ id: ID_SITUACAO[where.codigo as Codigo] })),
        },
        contratoTipoServico: { deleteMany: vi.fn(), createMany: vi.fn() },
        contratoImovel: { deleteMany: vi.fn(), create: vi.fn() },
        briefing: { findFirst: vi.fn().mockResolvedValue({ clienteId: 1 }) },
        versaoContrato: {
            aggregate: vi.fn().mockResolvedValue({ _max: { numero: 2 } }),
            create: vi.fn().mockResolvedValue({ id: 30 }),
            findFirst: vi.fn().mockResolvedValue({ ...versao(30, 3), contrato: { clienteId: 1 } }),
            update: vi.fn().mockResolvedValue({ id: 30 }),
        },
        aditivoContrato: {
            aggregate: vi.fn().mockResolvedValue({ _max: { numero: null } }),
            create: vi.fn().mockResolvedValue({ id: 50 }),
            findFirst: vi.fn().mockResolvedValue({ id: 50, numero: 1, documentoId: null, documentoAssinadoId: null, contrato: { clienteId: 1 } }),
            update: vi.fn().mockResolvedValue({ id: 50 }),
        },
        retratoContrato: { create: vi.fn().mockResolvedValue({ id: 80 }) },
        // Projeto que nasce na assinatura (ADR 013): sem etapas no template, a linha do tempo fica vazia
        projeto: { create: vi.fn().mockResolvedValue({ id: 12 }) },
        etapa: { findMany: vi.fn().mockResolvedValue([]) },
        linhaDoTempo: { findMany: vi.fn().mockResolvedValue([]) },
        documento: {
            create: vi.fn().mockResolvedValue({ id: 99 }),
            update: vi.fn().mockResolvedValue({ id: 98 }),
        },
        $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
    return prisma;
};

const servico = (prisma: ReturnType<typeof criarPrisma>) => new ContratoService(prisma as never);

const novo = { titulo: 'Reforma', clienteId: 1, imoveis: [{ imovelId: 10, tiposServicoIds: [2, 1, 2] }], modeloContratoId: 3 };

/** Empresa contratante já carregada para a mesclagem */
const empresa = (representante: object | null) => ({
    pjId: 4,
    pj: { razaoSocial: 'Silva Ltda', cnpj: '12345678000190', representanteCargo: 'Sócio', representante },
});
const JOAO = { nome: 'João Souza', cpf: '98765432100', rg: null, estadocivil: null };
const USUARIO = '0b6f2c1e-0000-4000-8000-000000000001';
const ASSINATURA = { localizado: String.raw`\\srv\Clientes\1 - Maria\assinado.pdf`, dataAssinatura: '2026-11-09' };

describe('ContratoService', () => {
    describe('consulta', () => {
        it('contratoBuscarTodos pagina e filtra por cliente, tipo de serviço e título', async () => {
            const prisma = criarPrisma();
            const resultado = await servico(prisma).contratoBuscarTodos(3, 10, { clienteId: 1, tipoServicoId: 5, titulo: 'Ref' });

            expect(prisma.contrato.findMany).toHaveBeenCalledWith(expect.objectContaining({
                skip: 20,
                take: 10,
                where: { ativo: true, clienteId: 1, tiposServico: { some: { tipoServicoId: 5 } }, titulo: { contains: 'Ref' } },
            }));
            expect(resultado).toMatchObject({ total: 1, pagina: 3, tamanho: 10 });
        });

        it('contratoBuscarPorId lança NotFound', async () => {
            await expect(servico(criarPrisma(null)).contratoBuscarPorId(9)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('contratoBuscarPrevia mescla o texto do modelo sem gravar', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).contratoBuscarPrevia(7)).resolves.toEqual({ texto: 'Contratante: Maria da Silva' });
            expect(prisma.versaoContrato.create).not.toHaveBeenCalled();
        });
    });

    describe('cadastro e edição', () => {
        it('regra 1: recusa imóvel de outro cliente', async () => {
            const prisma = criarPrisma();
            prisma.imovel.findFirst.mockResolvedValue({ clientes: [] });
            await expect(servico(prisma).contratoCadastrar(novo)).rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.contrato.create).not.toHaveBeenCalled();
        });

        it('recusa tipo de serviço inexistente', async () => {
            const prisma = criarPrisma();
            prisma.tipoServico.count.mockResolvedValue(1);
            await expect(servico(prisma).contratoCadastrar(novo)).rejects.toBeInstanceOf(NotFoundException);
        });

        it('cria em rascunho, com cada tipo de serviço uma vez no imóvel', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrar(novo);

            const { data } = prisma.contrato.create.mock.calls[0][0];
            expect(data.situacaoContratoId).toBe(ID_SITUACAO.RASCUNHO);
            expect(data.imoveis.create).toEqual([{ imovelId: 10, ordem: 1 }]);
            expect(prisma.contratoTipoServico.createMany).toHaveBeenCalledWith({
                data: [{ contratoId: 7, imovelId: 10, tipoServicoId: 2 }, { contratoId: 7, imovelId: 10, tipoServicoId: 1 }],
            });
        });

        it('ADR 016: vários imóveis, cada um com os seus tipos, na ordem enviada', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrar({ ...novo, imoveis: [{ imovelId: 10, tiposServicoIds: [1] }, { imovelId: 11, tiposServicoIds: [2] }] });

            expect(prisma.contrato.create.mock.calls[0][0].data.imoveis.create).toEqual([{ imovelId: 10, ordem: 1 }, { imovelId: 11, ordem: 2 }]);
            expect(prisma.contratoTipoServico.createMany).toHaveBeenCalledWith({
                data: [{ contratoId: 7, imovelId: 10, tipoServicoId: 1 }, { contratoId: 7, imovelId: 11, tipoServicoId: 2 }],
            });
        });

        it('ADR 016: recusa o mesmo imóvel duas vezes', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).contratoCadastrar({ ...novo, imoveis: [{ imovelId: 10, tiposServicoIds: [1] }, { imovelId: 10, tiposServicoIds: [2] }] }))
                .rejects.toThrow('Cada imóvel entra uma vez no contrato.');
        });

        it('ADR 016: recusa briefing de outro cliente', async () => {
            const prisma = criarPrisma();
            prisma.briefing.findFirst.mockResolvedValue({ clienteId: 2 });
            await expect(servico(prisma).contratoCadastrar({ ...novo, briefingId: 4 })).rejects.toThrow('O briefing não é do cliente do contrato.');
            expect(prisma.contrato.create).not.toHaveBeenCalled();
        });

        it('sem o seed das situações, explica o que fazer', async () => {
            const prisma = criarPrisma();
            prisma.situacaoContrato.findUnique.mockResolvedValue(null);
            await expect(servico(prisma).contratoCadastrar(novo)).rejects.toBeInstanceOf(InternalServerErrorException);
        });

        it('contrato assinado: recusa trocar o imóvel', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await expect(servico(prisma).contratoAtualizar(7, { imoveis: [{ imovelId: 11, tiposServicoIds: [1, 2] }] }))
                .rejects.toBeInstanceOf(ConflictException);
            expect(prisma.contrato.update).not.toHaveBeenCalled();
        });

        it('contrato assinado: aceita o formulário completo quando só o título muda', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await servico(prisma).contratoAtualizar(7, { ...novo, titulo: 'Novo título', imoveis: [{ imovelId: 10, tiposServicoIds: [1, 2] }] });

            expect(prisma.contrato.update).toHaveBeenCalledWith(expect.objectContaining({ data: { titulo: 'Novo título' } }));
            expect(prisma.contratoTipoServico.deleteMany).not.toHaveBeenCalled();
        });

        it('rascunho: trocar os tipos do imóvel substitui a lista', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoAtualizar(7, { imoveis: [{ imovelId: 10, tiposServicoIds: [4] }] });

            expect(prisma.contratoTipoServico.deleteMany).toHaveBeenCalledWith({ where: { contratoId: 7 } });
            expect(prisma.contratoImovel.deleteMany).toHaveBeenCalledWith({ where: { contratoId: 7 } });
            expect(prisma.contratoImovel.create).toHaveBeenCalledWith({ data: { contratoId: 7, imovelId: 10, ordem: 1 } });
            expect(prisma.contratoTipoServico.createMany).toHaveBeenCalledWith({ data: [{ contratoId: 7, imovelId: 10, tipoServicoId: 4 }] });
        });

        it('ADR 010: grava a empresa contratante do cliente', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrar({ ...novo, pjId: 4 });

            expect(prisma.clientePessoaJuridica.findUnique).toHaveBeenCalledWith(expect.objectContaining({
                where: { clienteId_pjId: { clienteId: 1, pjId: 4 } },
            }));
            expect(prisma.contrato.create.mock.calls[0][0].data.pjId).toBe(4);
        });

        it('ADR 010: recusa empresa que não é do cliente', async () => {
            const prisma = criarPrisma();
            prisma.clientePessoaJuridica.findUnique.mockResolvedValue(null);
            await expect(servico(prisma).contratoCadastrar({ ...novo, pjId: 4 })).rejects.toThrow('A empresa não pertence ao cliente do contrato.');
            expect(prisma.contrato.create).not.toHaveBeenCalled();
        });

        it('ADR 010: recusa empresa sem representante legal', async () => {
            const prisma = criarPrisma();
            prisma.clientePessoaJuridica.findUnique.mockResolvedValue({ pj: { representanteId: null } });
            await expect(servico(prisma).contratoCadastrar({ ...novo, pjId: 4 })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('ADR 010: cliente sem pessoa física precisa da empresa contratante', async () => {
            const prisma = criarPrisma();
            prisma.cliente.findUnique.mockResolvedValue({ pfId: null });
            await expect(servico(prisma).contratoCadastrar(novo)).rejects.toThrow('escolha a empresa contratante');
        });

        it('contrato assinado: recusa trocar a empresa contratante', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await expect(servico(prisma).contratoAtualizar(7, { pjId: 4 })).rejects.toBeInstanceOf(ConflictException);
        });

        it('trocar o cliente confere o imóvel contra o cliente novo', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).contratoAtualizar(7, { clienteId: 2 })).rejects.toBeInstanceOf(BadRequestException);
        });

        it('contratoDeletar desativa, mesmo assinado', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await servico(prisma).contratoDeletar(7);
            expect(prisma.contrato.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { ativo: false } });
        });
    });

    describe('versões (regras 8 e 9)', () => {
        it('sem texto, sela o modelo mesclado com o próximo número e o autor logado', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrarVersao(7, {}, USUARIO);

            const { data } = prisma.versaoContrato.create.mock.calls[0][0];
            expect(data).toMatchObject({ contratoId: 7, numero: 3, texto: 'Contratante: Maria da Silva', criadoPorId: USUARIO });
            expect(data.hash).toBe(hashDoTexto('Contratante: Maria da Silva'));
            expect(data.retratoId).toBe(80);
            expect(prisma.contrato.update).toHaveBeenCalledWith({
                where: { id: 7 },
                data: { situacaoContratoId: ID_SITUACAO.AGUARDANDO_ASSINATURA },
            });
        });

        it('ADRs 012 e 016: o retrato guarda contratante e cada imóvel com proprietário e os tipos na ordem da árvore', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrarVersao(7, {}, USUARIO);

            const { data } = prisma.retratoContrato.create.mock.calls[0][0];
            expect(data).toMatchObject({
                contratanteNome: 'Maria da Silva',
                contratanteDocumento: '12345678900',
                contratanteEmail: 'maria@email.com',
                representanteNome: null,
            });
            const [imovel] = data.imoveis.create;
            expect(imovel).toMatchObject({
                imovel: { connect: { id: 10 } },
                ordem: 1,
                logradouro: 'Rua A',
                tipo: 'Casa',
                proprietarioNome: 'Imob Ltda',
                proprietarioDocumento: '11222333000144',
                proprietarioMeioContato: 'WhatsApp',
            });
            expect(imovel.tiposServico.create).toEqual([
                { tipoServico: { connect: { id: 1 } }, titulo: 'Projeto', descricao: 'Arquitetura', grupo: null, ordem: 0 },
                { tipoServico: { connect: { id: 2 } }, titulo: 'Elétrico', descricao: 'Instalações', grupo: 'Projeto', ordem: 1 },
            ]);
        });

        it('com texto editado, mescla o texto enviado', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoCadastrarVersao(7, { texto: 'Contrato nº {{contrato.numero}}' }, USUARIO);
            expect(prisma.versaoContrato.create.mock.calls[0][0].data.texto).toBe('Contrato nº 7');
        });

        it('ADR 010: em nome da empresa, mescla a razão social', async () => {
            const prisma = criarPrisma(contratoCom('RASCUNHO', empresa(JOAO)));
            await servico(prisma).contratoCadastrarVersao(7, { texto: '{{cliente.nome}} por {{cliente.representante}}' }, USUARIO);
            expect(prisma.versaoContrato.create.mock.calls[0][0].data.texto).toBe('Silva Ltda por João Souza');
        });

        it('ADR 010: empresa que perdeu o representante não sela versão', async () => {
            const prisma = criarPrisma(contratoCom('RASCUNHO', empresa(null)));
            await expect(servico(prisma).contratoCadastrarVersao(7, {}, USUARIO)).rejects.toBeInstanceOf(BadRequestException);
            expect(prisma.versaoContrato.create).not.toHaveBeenCalled();
        });

        it('recusa campo desconhecido', async () => {
            const prisma = criarPrisma();
            await expect(servico(prisma).contratoCadastrarVersao(7, { texto: '{{cliente.nme}}' }, USUARIO))
                .rejects.toBeInstanceOf(BadRequestException);
        });

        it('regra 8: depois da assinatura, versão nova é recusada', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await expect(servico(prisma).contratoCadastrarVersao(7, {}, USUARIO)).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.versaoContrato.create).not.toHaveBeenCalled();
        });

        it('número repetido por geração simultânea vira Conflict', async () => {
            const prisma = criarPrisma();
            prisma.versaoContrato.create.mockRejectedValue(
                new Prisma.PrismaClientKnownRequestError('único', { code: 'P2002', clientVersion: 'x' }),
            );
            await expect(servico(prisma).contratoCadastrarVersao(7, {}, USUARIO)).rejects.toBeInstanceOf(ConflictException);
        });

        it('PDF gerado pela primeira vez cria o Documento ligado ao cliente', async () => {
            const prisma = criarPrisma();
            await servico(prisma).contratoRegistrarPdfVersao(7, 30, { localizado: 'C:\\Docs\\v3.pdf' });

            expect(prisma.documento.create).toHaveBeenCalledWith({
                data: { descricao: 'Contrato nº 7 - versão 3', localizado: 'C:\\Docs\\v3.pdf', clientes: { create: { clienteId: 1 } } },
                select: { id: true },
            });
            expect(prisma.versaoContrato.update).toHaveBeenCalledWith(expect.objectContaining({ data: { documentoId: 99 } }));
        });

        it('PDF gerado de novo só atualiza o caminho do Documento existente', async () => {
            const prisma = criarPrisma();
            prisma.versaoContrato.findFirst.mockResolvedValue({ ...versao(30, 3), documentoId: 98, contrato: { clienteId: 1 } });
            await servico(prisma).contratoRegistrarPdfVersao(7, 30, { localizado: 'C:\\Docs\\v3.pdf' });

            expect(prisma.documento.create).not.toHaveBeenCalled();
            expect(prisma.documento.update).toHaveBeenCalledWith({ where: { id: 98 }, data: { localizado: 'C:\\Docs\\v3.pdf' } });
        });

        it('regra 9: o PDF assinado da última versão marca o contrato como assinado', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA', { versoes: [versao(31, 2), versao(30, 1)] }));
            await servico(prisma).contratoAssinarVersao(7, 31, ASSINATURA);

            expect(prisma.documento.create.mock.calls[0][0].data.descricao).toBe('Contrato nº 7 - versão 2 assinada');
            expect(prisma.versaoContrato.update).toHaveBeenCalledWith(expect.objectContaining({
                where: { id: 31 },
                data: { documentoAssinadoId: 99, assinadaEm: new Date('2026-11-09') },
            }));
            expect(prisma.contrato.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { situacaoContratoId: ID_SITUACAO.ASSINADO } });
        });

        it('regra 2 (ADR 013): a assinatura cria o projeto com o título do contrato e os templates dos tipos marcados', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA', { versoes: [versao(31, 2)], projeto: null }));
            await servico(prisma).contratoAssinarVersao(7, 31, ASSINATURA);

            expect(prisma.projeto.create).toHaveBeenCalledWith({ data: { contratoId: 7, titulo: 'Reforma' }, select: { id: true } });
            expect(prisma.etapa.findMany.mock.calls[0][0].where.tipoServicoId).toEqual({ in: [2, 1] });
        });

        it('só a última versão pode ser assinada', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA', { versoes: [versao(31, 2), versao(30, 1)] }));
            await expect(servico(prisma).contratoAssinarVersao(7, 30, ASSINATURA)).rejects.toBeInstanceOf(ConflictException);
            expect(prisma.documento.create).not.toHaveBeenCalled();
        });

        it('recusa assinar de novo um contrato assinado', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO', { versoes: [versao(31, 2)] }));
            await expect(servico(prisma).contratoAssinarVersao(7, 31, ASSINATURA)).rejects.toBeInstanceOf(ConflictException);
        });

        it('versão de outro contrato não é encontrada', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA', { versoes: [versao(31, 1)] }));
            await expect(servico(prisma).contratoAssinarVersao(7, 999, ASSINATURA)).rejects.toBeInstanceOf(NotFoundException);
        });
    });

    describe('aditivos', () => {
        it('regra 8: antes da assinatura, aditivo é recusado', async () => {
            const prisma = criarPrisma(contratoCom('AGUARDANDO_ASSINATURA'));
            await expect(servico(prisma).contratoCadastrarAditivo(7, { titulo: 'A', texto: 'B' }, USUARIO))
                .rejects.toBeInstanceOf(ConflictException);
            expect(prisma.aditivoContrato.create).not.toHaveBeenCalled();
        });

        it('contrato assinado: sela o aditivo mesclado, começando do número 1', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await servico(prisma).contratoCadastrarAditivo(7, { titulo: 'Interiores', texto: 'Aditivo de {{cliente.nome}}' }, USUARIO);

            const { data } = prisma.aditivoContrato.create.mock.calls[0][0];
            expect(data).toMatchObject({ contratoId: 7, numero: 1, titulo: 'Interiores', texto: 'Aditivo de Maria da Silva', criadoPorId: USUARIO });
            expect(data.hash).toBe(hashDoTexto('Aditivo de Maria da Silva'));
        });

        it('assinar o aditivo grava o PDF e a data', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            await servico(prisma).contratoAssinarAditivo(7, 50, ASSINATURA);

            expect(prisma.aditivoContrato.update).toHaveBeenCalledWith(expect.objectContaining({
                data: { documentoAssinadoId: 99, assinadoEm: new Date('2026-11-09') },
            }));
        });

        it('recusa assinar de novo um aditivo assinado', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            prisma.aditivoContrato.findFirst.mockResolvedValue({ id: 50, numero: 1, documentoAssinadoId: 77, contrato: { clienteId: 1 } });
            await expect(servico(prisma).contratoAssinarAditivo(7, 50, ASSINATURA)).rejects.toBeInstanceOf(ConflictException);
        });

        it('aditivo de outro contrato não é encontrado', async () => {
            const prisma = criarPrisma(contratoCom('ASSINADO'));
            prisma.aditivoContrato.findFirst.mockResolvedValue(null);
            await expect(servico(prisma).contratoRegistrarPdfAditivo(7, 50, { localizado: 'x.pdf' })).rejects.toBeInstanceOf(NotFoundException);
        });
    });
});
