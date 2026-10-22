import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ServicoService {
    constructor(private readonly prisma: PrismaService) { }
    /**
     * Busca todos os serviços.
     * @returns Lista de serviços.
     */
    async buscarTodosTiposServico() {
        const servicos: IServico[] = await this.prisma.servico.findMany();
        return servicos;
    }

    /**
     * Busca um serviço pelo id e retornar os serviços associados a este.
     * @param id Id do serviço.
     * @returns Objeto contendo os dados do serviço.
     */
    async buscarTipoServicoPorId(id: number) {
        const servico = await this.prisma.servico.findUnique({
            where: { id },
            include: {
                referentes: {
                    omit: { servicoPaiId: true, servicoFilhoId: true },
                    include: { associado: true },
                }
            }
        });

        return servico;
    }

    /**
     * Cria um novo serviço.
     * @param servico Objeto contendo os dados do serviço a ser criado.
     * @returns Objeto contendo os dados do serviço criado.
     */
    async cadastrarTipoServico(servico: IServico) {
        try {
            return await this.prisma.servico.create({ data: servico });
        }
        catch (error) {
            throw new HttpException({
                status: 400,
                error: `Não foi possível executar ação devido ao erro (${error})`
            }, HttpStatus.BAD_REQUEST);
        }
    }

    /**
     * Atualiza um serviço.
     * @param id Id do serviço.
     * @param servico Objeto contendo os dados do serviço a ser atualizado.
     * @returns Objeto contendo os dados do serviço atualizado.
     */
    async atualizarTipoServico(id: number, servico: IServico) {
        try {
            const servicoExistente = await this.buscarTipoServicoPorId(id);

            if (!servicoExistente)
                return { message: "Serviço não encontrado!" };

            return await this.prisma.servico.update({ where: { id }, data: servico });
        }
        catch (error) {
            throw new HttpException({
                status: 400,
                error: `Não foi possível executar ação devido ao erro (${error})`
            }, HttpStatus.BAD_REQUEST);
        }
    }

    /**
     * Deleta um serviço.
     * @param id Id do serviço.
     * @returns Objeto contendo os dados do serviço deletado.
     */
    async deletarTipoServico(id: number) {
        try {
            return await this.prisma.servico.delete({ where: { id } });
        }
        catch (error) {
            throw new HttpException({
                status: 400,
                error: `Não foi possível executar ação devido ao erro (${error})`
            }, HttpStatus.BAD_REQUEST);
        }
    }

    /**
     * Cadastrar um serviço associado.
     * @param servicoPai Id do serviço pai.
     * @param servicoFilho Id do serviço filho.
     * @returns Objeto contendo os dados do serviço associado criado.
     */
    async cadastrarTipoServicoAssociado(servicoPaiId: number, servicoFilhoId: number) {
        const tiposAssociados = await this.prisma.servicoAssociado.findUnique({
            where: {
                servicoPaiId_servicoFilhoId: {
                    servicoPaiId,
                    servicoFilhoId
                }
            }
        })
        if (!tiposAssociados)
            return await this.prisma.servicoAssociado.create({
                data: { servicoPaiId, servicoFilhoId }
            });
        return { message: "Esse serviço já está associado!" }
    }

    /**
     * Deleta um serviço associado.
     * @param servicoPaiId Id do serviço pai.
     * @param servicoFilhoId Id do serviço filho.
     * @returns Objeto contendo os dados do serviço associado deletado.
     */
    async deletarTipoServicoAssociado(servicoPaiId: number, servicoFilhoId: number) {
        try {
            console.log('\n\n\n> Disparou esta função aqui meu amigo!\n\n\n')
            return null;
            await this.prisma.servicoAssociado.delete({
                where: {
                    servicoPaiId_servicoFilhoId: {
                        servicoPaiId,
                        servicoFilhoId,
                    }
                }
            });
        }
        catch (error) {
            throw new HttpException({
                status: 400,
                error: `Não foi possível executar ação devido ao erro (${error})`
            }, HttpStatus.BAD_REQUEST);
        }
    }
}


export class IServico {
    id: number;
    titulo: string;
    descricao: string;

    constructor(titulo: string, descricao: string) {
        this.titulo = titulo;
        this.descricao = descricao;
    }

    toString() {
        return `id: ${this.id} - titulo: ${this.titulo} - descricao: ${this.descricao}`;
    }
}
