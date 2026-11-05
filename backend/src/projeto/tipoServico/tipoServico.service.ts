import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ITipoServico {
    @ApiProperty({ description: 'Título do tipo de serviço', example: 'Projeto Básico' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiProperty({ description: 'Descrição detalhada do tipo de serviço', example: 'Projeto para aprovação na prefeitura' })
    @IsString()
    @MaxLength(255)
    descricao!: string;

    @ApiPropertyOptional({ description: 'Indica se o tipo de serviço está ativo', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class ITipoServicoParcial extends PartialType(ITipoServico) { }

@Injectable()
export class TipoServicoService {
    constructor(private readonly prisma: PrismaService) { }

    async tipoServicoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, tiposServicos] = await Promise.all([
            this.prisma.tipoServico.count({ where: { ativo: true } }),
            this.prisma.tipoServico.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    associados: {
                        include: { associado: true },
                    },
                    etapas: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            tiposServicos,
        };
    }

    async tipoServicoBuscarPorId(id: number) {
        const servico = await this.prisma.tipoServico.findUnique({
            where: { id },
            include: {
                associados: {
                    include: { associado: true },
                },
                referentes: {
                    include: { referente: true },
                },
                etapas: true,
            },
        });

        if (!servico) {
            throw new NotFoundException(`Tipo de Serviço com ID ${id} não encontrado.`);
        }

        return servico;
    }

    async tipoServicoBuscarPorTitulo(titulo: string) {
        return this.prisma.tipoServico.findUnique({
            where: { titulo },
        });
    }

    async tipoServicoCadastrar(data: ITipoServico) {
        const existente = await this.tipoServicoBuscarPorTitulo(data.titulo);

        if (existente && existente.ativo) {
            throw new ConflictException(`Tipo de Serviço com o título '${data.titulo}' já cadastrado.`);
        }

        if (existente && !existente.ativo) {
            return this.prisma.tipoServico.update({
                where: { id: existente.id },
                data: {
                    ativo: true,
                    descricao: data.descricao,
                },
            });
        }

        return this.prisma.tipoServico.create({
            data: {
                titulo: data.titulo,
                descricao: data.descricao,
                ativo: data.ativo ?? true,
            },
        });
    }

    async tipoServicoAtualiza(id: number, data: ITipoServicoParcial) {
        await this.tipoServicoBuscarPorId(id);

        if (data.titulo) {
            const existente = await this.tipoServicoBuscarPorTitulo(data.titulo);
            if (existente && existente.id !== id) {
                throw new ConflictException(`Tipo de Serviço com o título '${data.titulo}' já cadastrado.`);
            }
        }

        return this.prisma.tipoServico.update({
            where: { id },
            data: {
                ...(data.titulo && { titulo: data.titulo }),
                ...(data.descricao && { descricao: data.descricao }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
            },
        });
    }

    async tipoServicoDeletar(id: number) {
        await this.tipoServicoBuscarPorId(id);

        await this.prisma.tipoServico.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Tipo de Serviço desativado com sucesso.' };
    }
}
