import { BadRequestException, ValidationPipe, type Type } from '@nestjs/common';
import { ICliente, IClienteParcial } from '../pessoas/cliente/cliente.service.js';
import { IPessoaFisicaParcial } from '../pessoas/pessoaFisica/pessoaFisica.service.js';
import { IOrdemDeServico, IOrdemDeServicoParcial } from '../projeto/ordemDeServico/ordemDeServico.service.js';
import { IEndereco } from '../projeto/endereco/endereco.service.js';
import { IAuthLogin } from '../auth/auth.service.js';

// Mesma configuração de backend/src/main.ts
const pipe = new ValidationPipe({ whitelist: true, transform: true });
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
            pj: { cnpj: '12345678000199', razaoSocial: 'Silva Ltda', nomeFantasia: null, representanteCargo: 'Sócio' },
        };

        const dto = await validar(ICliente, body) as ICliente & { campoInventado?: string };

        expect(dto.campoInventado).toBeUndefined();
        expect(dto.pf?.rg?.orgao).toBe('SSP');
        expect(dto.pj?.razaoSocial).toBe('Silva Ltda');
        expect(dto.telefone).toBeNull();
    });

    it('aceita atualização parcial de cliente com pjId null (desvincular PJ)', async () => {
        const dto = await validar(IClienteParcial, { pjId: null }) as IClienteParcial;
        expect(dto.pjId).toBeNull();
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

    it('recusa endereço com CEP fora do padrão', async () => {
        const body = { cep: '01310-100', estado: 'SP', cidade: 'SP', bairro: 'Centro', logradouro: 'Rua A', numero: '1' };
        await expect(validar(IEndereco, body)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('recusa login sem senha', async () => {
        await expect(validar(IAuthLogin, { username: 'admin' })).rejects.toBeInstanceOf(BadRequestException);
    });
});
