import { BadRequestException, type Type } from '@nestjs/common';
import { ICliente, IClienteParcial } from '../pessoas/cliente/cliente.service.js';
import { IPessoaFisicaParcial } from '../pessoas/pessoaFisica/pessoaFisica.service.js';
import { IOrdemDeServico, IOrdemDeServicoParcial } from '../projeto/ordemDeServico/ordemDeServico.service.js';
import { IImovel } from '../projeto/imovel/imovel.service.js';
import { IAuthLogin } from '../auth/auth.service.js';
import { criarValidationPipe } from './validacao.js';

// Mesma configuração de backend/src/main.ts
const pipe = criarValidationPipe();
const validar = (metatype: Type<unknown>, body: unknown) =>
    pipe.transform(body, { type: 'body', metatype });

const UUID = '3f2b8c1e-7a4d-4e9b-9c2a-1d5e6f7a8b9c';

describe('ValidationPipe global com os DTOs', () => {
    it('aceita o cadastro de cliente enviado pelo desktop e descarta campos desconhecidos', async () => {
        const body = {
            email: 'maria@email.com',
            celular: '11987654321',
            telefone: null,
            campoInventado: 'x',
            pf: {
                cpf: '12345678901',
                nome: 'Maria da Silva',
                dataNascimento: '1985-07-14T00:00:00.000Z',
                estadoCivilId: 1,
                rg: { rg: '123456789', copiaRg: false, uf: 'SP', orgao: 'SSP', dataEmissao: '2015-03-20T00:00:00.000Z' },
            },
            pessoasJuridicas: [{
                cnpj: '12345678000199', razaoSocial: 'Silva Ltda', nomeFantasia: null, representanteCargo: 'Sócio',
                contratoSocial: '35212345678', contatoNome: 'Joana', contato: 'joana@silva.com.br', representanteEhCliente: true,
            }],
        };

        const dto = await validar(ICliente, body) as ICliente & { campoInventado?: string };

        expect(dto.campoInventado).toBeUndefined();
        expect(dto.pf?.rg?.orgao).toBe('SSP');
        expect(dto.pessoasJuridicas?.[0].razaoSocial).toBe('Silva Ltda');
        expect(dto.pessoasJuridicas?.[0].representanteEhCliente).toBe(true);
        expect(dto.telefone).toBeNull();
    });

    it('aceita atualização parcial de cliente sem e-mail e com a lista de empresas vazia (desvincular)', async () => {
        const dto = await validar(IClienteParcial, { email: null, pessoasJuridicas: [] }) as IClienteParcial;
        expect(dto.email).toBeNull();
        expect(dto.pessoasJuridicas).toEqual([]);
    });

    it('aceita o representante de terceiro dentro da empresa do cliente', async () => {
        const body = {
            celular: '11987654321',
            pessoasJuridicas: [{
                cnpj: '12345678000199', razaoSocial: 'Silva Ltda',
                representante: { cpf: '98765432100', nome: 'João Souza', rg: { rg: '987654321', uf: 'RJ', orgao: 'SSP', dataEmissao: '2010-01-01' } },
            }],
        };
        const dto = await validar(ICliente, body) as ICliente;
        expect(dto.pf).toBeUndefined();
        expect(dto.pessoasJuridicas?.[0].representante?.rg?.uf).toBe('RJ');
    });

    it('aceita atualização parcial da PF só com a flag de cópia', async () => {
        const dto = await validar(IPessoaFisicaParcial, { copiaCpf: true }) as IPessoaFisicaParcial;
        expect(dto.copiaCpf).toBe(true);
    });

    it('aceita a OS do desktop com campos nulos e mantém os serviços', async () => {
        const body = {
            clienteId: 1, imovelId: null, responsavelId: UUID, revisorId: UUID, situacaoId: null,
            titulo: 'Casa Silva', descricao: null, dataPrazo: '2026-12-15T00:00:00.000Z',
            dataRecebido: null, dataFinalizacao: null,
            servicos: [{ id: 3, tipoServicoId: 2, observacao: null }, { tipoServicoId: 5 }],
        };

        const dto = await validar(IOrdemDeServicoParcial, body) as IOrdemDeServico;

        expect(dto.servicos).toHaveLength(2);
        expect(dto.servicos?.[0]).toMatchObject({ id: 3, tipoServicoId: 2 });
    });

    it('recusa OS sem título, com revisor inválido e tipo de serviço não numérico', async () => {
        const body = {
            clienteId: 1, responsavelId: UUID, revisorId: 'abc', dataPrazo: '2026-12-15',
            servicos: [{ tipoServicoId: 'dois' }],
        };
        await expect(validar(IOrdemDeServico, body)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa imóvel com CEP fora do padrão', async () => {
        const body = { tipoImovelId: 1, clienteIds: [1], cep: '01310-100', estado: 'SP', cidade: 'SP', bairro: 'Centro', logradouro: 'Rua A', numero: '1' };
        await expect(validar(IImovel, body)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa área com mais de duas casas decimais ou negativa', async () => {
        const base = { tipoImovelId: 1, clienteIds: [1], cep: '01310100', estado: 'SP', cidade: 'SP', bairro: 'Centro', logradouro: 'Rua A', numero: '1' };
        await expect(validar(IImovel, { ...base, areaTotal: 10.123 })).rejects.toBeInstanceOf(BadRequestException);
        await expect(validar(IImovel, { ...base, areaUtil: -1 })).rejects.toBeInstanceOf(BadRequestException);
        await expect(validar(IImovel, { ...base, areaTotal: 250.5, areaUtil: 180 })).resolves.toMatchObject({ areaTotal: 250.5 });
    });

    it('recusa login sem senha', async () => {
        await expect(validar(IAuthLogin, { username: 'admin' })).rejects.toBeInstanceOf(BadRequestException);
    });

    it('devolve as mensagens em português, com o caminho do campo e sem repetir', async () => {
        const mensagens = async (metatype: Type<unknown>, body: unknown) => {
            try {
                await validar(metatype, body);
                return [];
            } catch (e) {
                return (e as BadRequestException).getResponse() as { error: string; message: string[] };
            }
        };

        const os = await mensagens(IOrdemDeServico, {
            clienteId: 'um', responsavelId: UUID, revisorId: 'abc', titulo: 'x'.repeat(101),
            dataPrazo: 'amanhã', servicos: [{ tipoServicoId: 'dois' }],
        });
        expect(os).toMatchObject({ error: 'Dados inválidos' });
        expect((os as { message: string[] }).message).toEqual(expect.arrayContaining([
            'clienteId deve ser um número inteiro',
            'revisorId deve ser um UUID válido',
            'titulo deve ter no máximo 100 caracteres',
            'dataPrazo deve ser uma data válida (ex.: 2026-12-15)',
            'servicos[0].tipoServicoId deve ser um número inteiro',
        ]));

        const cliente = await mensagens(ICliente, { pf: { rg: { uf: 'SPX' } } });
        expect((cliente as { message: string[] }).message).toContain('pf.rg.uf deve ter no máximo 2 caracteres');

        const login = await mensagens(IAuthLogin, {});
        expect((login as { message: string[] }).message).toEqual(['Informe o nome de usuário', 'Informe a senha']);
    });
});
