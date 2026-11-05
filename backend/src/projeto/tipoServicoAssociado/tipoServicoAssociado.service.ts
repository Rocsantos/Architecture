import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsInt } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ITipoServicoAssociado {
    @ApiProperty({ description: 'ID do serviço pai', example: 1 })
    @IsInt()
    servicoPaiId!: number;

    @ApiProperty({ description: 'ID do serviço filho associado', example: 2 })
    @IsInt()
    servicoFilhoId!: number;
}

export class ITipoServicoAssociadoParcial extends PartialType(ITipoServicoAssociado) { }

@Injectable()
export class TipoServicoAssociadoService {
    constructor(private readonly prisma: PrismaService) { }

    async tipoServicoAssociadoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, associacoes] = await Promise.all([
            this.prisma.tipoServicoAssociado.count(),
            this.prisma.tipoServicoAssociado.findMany({
                skip,
                take: tamanho,
                include: {
                    referente: true,
                    associado: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            associacoes,
        };
    }

    async tipoServicoAssociadoBuscarPorId(id: number) {
        const associado = await this.prisma.tipoServicoAssociado.findUnique({
            where: { id },
            include: {
                referente: true,
                associado: true,
            },
        });

        if (!associado) {
            throw new NotFoundException(`Tipo de Serviço Associado com ID ${id} não encontrado.`);
        }

        return associado;
    }

    async tipoServicoAssociadoCadastrar(data: ITipoServicoAssociado) {
        const existente = await this.prisma.tipoServicoAssociado.findUnique({
            where: {
                servicoPaiId_servicoFilhoId: {
                    servicoPaiId: data.servicoPaiId,
                    servicoFilhoId: data.servicoFilhoId,
                },
            },
        });

        if (existente) {
            throw new ConflictException('Esta associação entre tipos de serviço já existe.');
        }

        return this.prisma.tipoServicoAssociado.create({
            data: {
                servicoPaiId: data.servicoPaiId,
                servicoFilhoId: data.servicoFilhoId,
            },
            include: {
                referente: true,
                associado: true,
            },
        });
    }

    async tipoServicoAssociadoAtualiza(id: number, data: ITipoServicoAssociadoParcial) {
        await this.tipoServicoAssociadoBuscarPorId(id);

        if (data.servicoPaiId && data.servicoFilhoId) {
            const existente = await this.prisma.tipoServicoAssociado.findUnique({
                where: {
                    servicoPaiId_servicoFilhoId: {
                        servicoPaiId: data.servicoPaiId,
                        servicoFilhoId: data.servicoFilhoId,
                    },
                },
            });

            if (existente && existente.id !== id) {
                throw new ConflictException('Já existe uma associação com esses dois serviços.');
            }
        }

        return this.prisma.tipoServicoAssociado.update({
            where: { id },
            data: {
                ...(data.servicoPaiId && { servicoPaiId: data.servicoPaiId }),
                ...(data.servicoFilhoId && { servicoFilhoId: data.servicoFilhoId }),
            },
            include: {
                referente: true,
                associado: true,
            },
        });
    }

    async tipoServicoAssociadoDeletar(id: number) {
        await this.tipoServicoAssociadoBuscarPorId(id);

        await this.prisma.tipoServicoAssociado.delete({
            where: { id },
        });

        return { message: 'Associação entre tipos de serviço deletada com sucesso.' };
    }
}
