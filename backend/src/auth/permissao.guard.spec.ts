import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common/enums/request-method.enum';
import { Reflector } from '@nestjs/core';
import { Acao, CARGO_ADMIN, ENTIDADE, Entidade, PERMISSAO_METADATA, PermissaoGuard } from './permissao.guard.js';
import { AuthController } from './auth.controller.js';
import { CargoController } from '../pessoas/cargo/cargo.controller.js';
import { ClienteController } from '../pessoas/cliente/cliente.controller.js';
import { PessoaFisicaController } from '../pessoas/pessoaFisica/pessoaFisica.controller.js';
import { PessoaJuridicaController } from '../pessoas/pessoaJuridica/pessoaJuridica.controller.js';
import { UsuarioController } from '../pessoas/usuario/usuario.controller.js';
import { ConfiguracaoController } from '../configuracao/configuracao.controller.js';
import { DocumentoController } from '../projeto/documento/documento.controller.js';
import { ImovelController } from '../projeto/imovel/imovel.controller.js';
import { EtapaController } from '../projeto/etapa/etapa.controller.js';
import { FaseController } from '../projeto/fase/fase.controller.js';
import { LinhaDoTempoController } from '../projeto/linhaDoTempo/linhaDoTempo.controller.js';
import { OrdemDeServicoController } from '../projeto/ordemDeServico/ordemDeServico.controller.js';
import { ServicoController } from '../projeto/servico/servico.controller.js';
import { SituacaoController } from '../projeto/situacao/situacao.controller.js';
import { TipoServicoController } from '../projeto/tipoServico/tipoServico.controller.js';
import { TipoServicoAssociadoController } from '../projeto/tipoServicoAssociado/tipoServicoAssociado.controller.js';
import { ContratoController } from '../contrato/contrato/contrato.controller.js';
import { ModeloContratoController } from '../contrato/modeloContrato/modeloContrato.controller.js';
import { ProjetoController } from '../projeto/projeto/projeto.controller.js';
import { TagController } from '../projeto/tag/tag.controller.js';
import { BriefingController } from '../briefing/briefing/briefing.controller.js';
import { ModeloBriefingController } from '../briefing/modeloBriefing/modeloBriefing.controller.js';

const contexto = (exigida: { entidade: Entidade; acoes: Acao[] } | undefined, user?: { id: string }) => {
    const handler = () => undefined;
    if (exigida) Reflect.defineMetadata(PERMISSAO_METADATA, exigida, handler);
    return {
        getHandler: () => handler,
        getClass: () => class { },
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
};

const guardCom = (cargo: unknown, ativo = true) =>
    new PermissaoGuard(new Reflector(), { usuario: { findUnique: async () => ({ ativo, cargo }) } } as never);

const cargoCom = (permissao: Partial<Record<Acao, boolean>> | null, nome = 'ARQUITETO', ativo = true) => ({
    nome,
    ativo,
    permissoes: permissao ? [permissao] : [],
});

const EDITAR_OS = { entidade: ENTIDADE.OS, acoes: ['editar'] as Acao[] };

describe('PermissaoGuard', () => {
    it('permite quem tem a ação na entidade', async () => {
        await expect(guardCom(cargoCom({ editar: true })).canActivate(contexto(EDITAR_OS, { id: 'u1' }))).resolves.toBe(true);
    });

    it('permite quando a rota aceita mais de uma ação e o cargo tem uma delas', async () => {
        const exigida = { entidade: ENTIDADE.CLIENTE, acoes: ['criar', 'editar'] as Acao[] };
        await expect(guardCom(cargoCom({ editar: true })).canActivate(contexto(exigida, { id: 'u1' }))).resolves.toBe(true);
    });

    it('recusa quem não tem a ação marcada', async () => {
        await expect(guardCom(cargoCom({ ver: true, editar: false })).canActivate(contexto(EDITAR_OS, { id: 'u1' })))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recusa quem não tem linha da entidade', async () => {
        await expect(guardCom(cargoCom(null)).canActivate(contexto(EDITAR_OS, { id: 'u1' })))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('libera o cargo ADMIN mesmo sem linhas de permissão', async () => {
        await expect(guardCom(cargoCom(null, CARGO_ADMIN)).canActivate(contexto(EDITAR_OS, { id: 'u1' }))).resolves.toBe(true);
    });

    it('recusa cargo inativo', async () => {
        await expect(guardCom(cargoCom({ editar: true }, 'X', false)).canActivate(contexto(EDITAR_OS, { id: 'u1' })))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recusa usuário desativado, mesmo com o cargo certo', async () => {
        await expect(guardCom(cargoCom({ editar: true }), false).canActivate(contexto(EDITAR_OS, { id: 'u1' })))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recusa usuário sem cargo', async () => {
        await expect(guardCom(null).canActivate(contexto(EDITAR_OS, { id: 'u1' })))
            .rejects.toBeInstanceOf(ForbiddenException);
    });

    it('recusa requisição sem usuário autenticado', async () => {
        await expect(guardCom(cargoCom({ editar: true })).canActivate(contexto(EDITAR_OS)))
            .rejects.toBeInstanceOf(ForbiddenException);
    });
});

describe('Permissão exigida por rota', () => {
    const rotas = (controller: { prototype: object }) => {
        const proto = controller.prototype as Record<string, object>;
        return Object.getOwnPropertyNames(proto)
            .filter(nome => nome !== 'constructor' && Reflect.hasMetadata(METHOD_METADATA, proto[nome]))
            .map(nome => ({
                nome,
                metodo: Reflect.getMetadata(METHOD_METADATA, proto[nome]) as RequestMethod,
                exigida: Reflect.getMetadata(PERMISSAO_METADATA, proto[nome]) as { entidade: string; acoes: string[] } | undefined,
            }));
    };

    const ACAO_POR_METODO: Partial<Record<RequestMethod, string>> = {
        [RequestMethod.GET]: 'ver',
        [RequestMethod.POST]: 'criar',
        [RequestMethod.PUT]: 'editar',
        [RequestMethod.DELETE]: 'excluir',
    };

    it.each([
        ['cliente', ClienteController, ENTIDADE.CLIENTE],
        ['documento', DocumentoController, ENTIDADE.DOCUMENTO],
    ])('%s: cada verbo exige a ação correspondente', (_, controller, entidade) => {
        const lista = rotas(controller);
        expect(lista.length).toBeGreaterThanOrEqual(4);
        for (const rota of lista) {
            expect(rota.exigida, rota.nome).toEqual({ entidade, acoes: [ACAO_POR_METODO[rota.metodo]] });
        }
    });

    it('cargo: cada verbo exige a ação correspondente, e o catálogo serve a quem lê ou monta o checklist', () => {
        for (const rota of rotas(CargoController)) {
            const esperado = rota.nome === 'cargoBuscarCatalogoPermissoes'
                ? ['ver', 'criar', 'editar']
                : [ACAO_POR_METODO[rota.metodo]];
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.CARGO, acoes: esperado });
        }
    });

    it.each([
        ['pf', PessoaFisicaController],
        ['pj', PessoaJuridicaController],
    ])('%s: parte do cadastro de cliente, escreve com criar ou editar', (_, controller) => {
        for (const rota of rotas(controller)) {
            const esperado = rota.metodo === RequestMethod.GET ? ['ver']
                : rota.metodo === RequestMethod.DELETE ? ['excluir'] : ['criar', 'editar'];
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.CLIENTE, acoes: esperado });
        }
    });

    it('imovel: parte do cadastro de cliente; desvincular é editar e a lista de tipos é aberta', () => {
        const lista = rotas(ImovelController);
        expect(lista.length).toBeGreaterThanOrEqual(8);
        for (const rota of lista) {
            if (rota.nome === 'imovelBuscarTipos') {
                expect(rota.exigida, rota.nome).toBeUndefined();
                continue;
            }
            const esperado = rota.nome === 'imovelDesvincularCliente' ? ['editar']
                : rota.metodo === RequestMethod.GET ? ['ver']
                : rota.metodo === RequestMethod.DELETE ? ['excluir'] : ['criar', 'editar'];
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.CLIENTE, acoes: esperado });
        }
    });

    it('servico: pertence à OS', () => {
        for (const rota of rotas(ServicoController)) {
            expect(rota.exigida?.entidade, rota.nome).toBe(ENTIDADE.OS);
        }
    });

    it('os: cada verbo exige a ação correspondente; situação e tags exigem ver e a regra por registro fica na service', () => {
        const POR_REGISTRO = ['ordemDeServicoAlterarSituacao', 'ordemDeServicoAlterarTags', 'ordemDeServicoDevolverDocumento'];
        const lista = rotas(OrdemDeServicoController);
        expect(lista.map(r => r.nome)).toEqual(expect.arrayContaining(POR_REGISTRO));
        for (const rota of lista) {
            // Anexar documento à OS é criar documento (ADR 014)
            if (rota.nome === 'ordemDeServicoCadastrarDocumento') {
                expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.DOCUMENTO, acoes: ['criar'] });
                continue;
            }
            const esperado = POR_REGISTRO.includes(rota.nome) ? 'ver' : ACAO_POR_METODO[rota.metodo];
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.OS, acoes: [esperado] });
        }
    });

    it('projeto: nasce na assinatura (sem POST) e cada verbo exige a ação correspondente', () => {
        const lista = rotas(ProjetoController);
        expect(lista.map(r => r.metodo)).not.toContain(RequestMethod.POST);
        for (const rota of lista) {
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.PROJETO, acoes: [ACAO_POR_METODO[rota.metodo]] });
        }
    });

    it('linha do tempo do projeto (ADR 013): ver exige Ver em Projetos; qualquer mudança exige Editar', () => {
        const lista = rotas(LinhaDoTempoController);
        expect(lista.length).toBeGreaterThanOrEqual(6);
        for (const rota of lista) {
            const esperado = rota.metodo === RequestMethod.GET ? 'ver' : 'editar';
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.PROJETO, acoes: [esperado] });
        }
    });

    it('contrato: consulta exige ver, e versão, aditivo, PDF e assinatura exigem editar', () => {
        const ESCRITA_DO_CONTRATO = [
            'contratoCadastrarVersao', 'contratoRegistrarPdfVersao', 'contratoAssinarVersao',
            'contratoCadastrarAditivo', 'contratoRegistrarPdfAditivo', 'contratoAssinarAditivo',
        ];
        const lista = rotas(ContratoController);
        expect(lista.map(r => r.nome)).toEqual(expect.arrayContaining(ESCRITA_DO_CONTRATO));
        for (const rota of lista) {
            const esperado = ESCRITA_DO_CONTRATO.includes(rota.nome) ? 'editar' : ACAO_POR_METODO[rota.metodo];
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.CONTRATO, acoes: [esperado] });
        }
    });

    it.each([
        ['modelo-contrato', ModeloContratoController, ENTIDADE.MODELO_CONTRATO],
        ['tag', TagController, ENTIDADE.TAG],
        ['modelo-briefing', ModeloBriefingController, ENTIDADE.MODELO_BRIEFING],
    ])('%s: consulta livre e cada escrita exige a ação do verbo', (_, controller, entidade) => {
        const lista = rotas(controller);
        expect(lista.length).toBeGreaterThanOrEqual(5);
        for (const rota of lista) {
            if (rota.metodo === RequestMethod.GET) expect(rota.exigida, rota.nome).toBeUndefined();
            else expect(rota.exigida, rota.nome).toEqual({ entidade, acoes: [ACAO_POR_METODO[rota.metodo]] });
        }
    });

    it.each([
        ['tipo-servico', TipoServicoController, ENTIDADE.TIPO_SERVICO],
        ['tipo-servico-associado', TipoServicoAssociadoController, ENTIDADE.TIPO_SERVICO],
        ['situacao', SituacaoController, ENTIDADE.SITUACAO],
    ])('%s: consulta livre e escrita controlada', (_, controller, entidade) => {
        for (const rota of rotas(controller)) {
            if (rota.metodo === RequestMethod.GET) expect(rota.exigida, rota.nome).toBeUndefined();
            else expect(rota.exigida?.entidade, rota.nome).toBe(entidade);
        }
    });

    it.each([
        ['etapa', EtapaController],
        ['fase', FaseController],
    ])('%s: template do fluxograma em TIPO_SERVICO, com consulta livre', (_, controller) => {
        const lista = rotas(controller);
        expect(lista.length).toBeGreaterThanOrEqual(5);
        for (const rota of lista) {
            if (rota.metodo === RequestMethod.GET) expect(rota.exigida, rota.nome).toBeUndefined();
            else expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.TIPO_SERVICO, acoes: [ACAO_POR_METODO[rota.metodo]] });
        }
    });

    it('briefing (ADR 016): tudo em BRIEFING; respostas e PDF aceitam criar ou editar; imóveis exigem ver aqui e Clientes na service', () => {
        const esperado: Record<string, string[]> = {
            briefingBuscarTodos: ['ver'],
            briefingBuscarPorId: ['ver'],
            briefingBuscarRelatorio: ['ver'],
            briefingBuscarContrato: ['ver'],
            briefingCadastrar: ['criar'],
            briefingCriarImoveis: ['ver'],
            briefingAtualizar: ['editar'],
            briefingSalvarRespostas: ['criar', 'editar'],
            briefingRegistrarPdf: ['criar', 'editar'],
            briefingDeletar: ['excluir'],
        };
        const lista = rotas(BriefingController);
        expect(lista.map(r => r.nome).sort()).toEqual(Object.keys(esperado).sort());
        for (const rota of lista) {
            expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.BRIEFING, acoes: esperado[rota.nome] });
        }
    });

    it('usuario: resumo aberto e o restante controlado', () => {
        for (const rota of rotas(UsuarioController)) {
            if (rota.nome === 'usuarioBuscarResumo') expect(rota.exigida).toBeUndefined();
            else expect(rota.exigida?.entidade, rota.nome).toBe(ENTIDADE.USUARIO);
        }
    });

    it('configuracao: consulta livre e edição controlada', () => {
        for (const rota of rotas(ConfiguracaoController)) {
            if (rota.metodo === RequestMethod.GET) expect(rota.exigida, rota.nome).toBeUndefined();
            else expect(rota.exigida, rota.nome).toEqual({ entidade: ENTIDADE.CONFIGURACAO, acoes: ['editar'] });
        }
    });

    it('auth: register exige criar usuário, login e me não exigem permissão', () => {
        const porNome = Object.fromEntries(rotas(AuthController).map(r => [r.nome, r.exigida]));
        expect(porNome.register).toEqual({ entidade: ENTIDADE.USUARIO, acoes: ['criar'] });
        expect(porNome.login).toBeUndefined();
        expect(porNome.me).toBeUndefined();
    });
});
