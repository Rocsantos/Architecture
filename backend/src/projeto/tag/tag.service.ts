import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsHexColor, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ITag {
    @ApiProperty({ description: 'Nome da tag', example: 'URGENTE' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    nome!: string;

    @ApiProperty({ description: 'Cor hexadecimal (#RRGGBB)', example: '#FF3707' })
    @IsHexColor()
    @Length(7, 7)
    cor!: string;

    @ApiPropertyOptional({ description: 'Indica se a tag está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class ITagParcial extends PartialType(ITag) { }

export interface ITagFiltro {
    /** Parte do nome */
    nome?: string;
}

@Injectable()
export class TagService {
    constructor(private readonly prisma: PrismaService) { }

    async tagBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: ITagFiltro = {}) {
        try {
            const nome = filtros.nome?.trim();
            const where: Prisma.TagWhereInput = { ativo: true, ...(nome && { nome: { contains: nome } }) };
            const [total, tags] = await Promise.all([
                this.prisma.tag.count({ where }),
                this.prisma.tag.findMany({ where, skip: (pagina - 1) * tamanho, take: tamanho, orderBy: { nome: 'asc' } }),
            ]);
            return { total, pagina, tamanho, tags };
        } catch (erro) {
            throw erro;
        }
    }

    async tagBuscarPorId(id: number) {
        try {
            const tag = await this.prisma.tag.findUnique({ where: { id } });
            if (!tag) {
                throw new NotFoundException(`Tag com ID ${id} não encontrada.`);
            }
            return tag;
        } catch (erro) {
            throw erro;
        }
    }

    /** O nome não é único no schema: a service garante. Uma tag desativada com o mesmo nome é reativada. */
    async tagCadastrar(data: ITag) {
        try {
            const nome = data.nome.trim();
            const existente = await this.prisma.tag.findFirst({ where: { nome } });
            if (existente) {
                if (existente.ativo) {
                    throw new ConflictException(`Tag com o nome '${nome}' já existe.`);
                }
                return await this.prisma.tag.update({ where: { id: existente.id }, data: { ativo: true, cor: data.cor } });
            }
            return await this.prisma.tag.create({ data: { nome, cor: data.cor, ativo: data.ativo ?? true } });
        } catch (erro) {
            throw erro;
        }
    }

    async tagAtualizar(id: number, data: ITagParcial) {
        try {
            await this.tagBuscarPorId(id);
            const nome = data.nome?.trim();
            if (nome) {
                const existente = await this.prisma.tag.findFirst({ where: { nome, id: { not: id } } });
                if (existente) {
                    throw new ConflictException(`Tag com o nome '${nome}' já existe.`);
                }
            }
            return await this.prisma.tag.update({
                where: { id },
                data: {
                    ...(nome && { nome }),
                    ...(data.cor && { cor: data.cor }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                },
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa a tag. O vínculo com as OS fica guardado e volta a aparecer se a tag for reativada. */
    async tagDeletar(id: number) {
        try {
            await this.tagBuscarPorId(id);
            await this.prisma.tag.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }
}
