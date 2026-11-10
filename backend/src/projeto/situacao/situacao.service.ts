import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsHexColor, IsInt, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Códigos de `CategoriaSituacao`, populada pela migração e pelo seed. A regra do revisor usa o código. */
export const CATEGORIA_SITUACAO = {
    A_FAZER: 'A_FAZER',
    EM_ANDAMENTO: 'EM_ANDAMENTO',
    EM_REVISAO: 'EM_REVISAO',
    CONCLUIDA: 'CONCLUIDA',
    ATRASADA: 'ATRASADA',
} as const;

export class ISituacao {
    @ApiProperty({ description: 'Nome descritivo da situação', example: 'EM ANDAMENTO' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    nome!: string;

    @ApiPropertyOptional({ description: 'Cor hexadecimal (#RRGGBB)', default: '#000000', example: '#00BCD4' })
    @IsOptional()
    @IsHexColor()
    @Length(7, 7)
    cor?: string;

    @ApiProperty({ description: 'ID da categoria fixa (GET /situacao/categorias)', example: 2 })
    @IsInt()
    categoriaId!: number;

    @ApiPropertyOptional({ description: 'Indica se a situação está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class ISituacaoParcial extends PartialType(ISituacao) { }

const INCLUDE_SITUACAO = { categoria: true } satisfies Prisma.SituacaoInclude;

@Injectable()
export class SituacaoService {
    constructor(private readonly prisma: PrismaService) { }

    async situacaoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        try {
            const where: Prisma.SituacaoWhereInput = { ativo: true };
            const [total, situacoes] = await Promise.all([
                this.prisma.situacao.count({ where }),
                this.prisma.situacao.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ categoriaId: 'asc' }, { nome: 'asc' }],
                    include: INCLUDE_SITUACAO,
                }),
            ]);
            return { total, pagina, tamanho, situacoes };
        } catch (erro) {
            throw erro;
        }
    }

    /** Lista fixa das categorias. Pequena e sem paginação. */
    async situacaoBuscarCategorias() {
        try {
            return await this.prisma.categoriaSituacao.findMany({ orderBy: { id: 'asc' } });
        } catch (erro) {
            throw erro;
        }
    }

    async situacaoBuscarPorId(id: number) {
        try {
            const situacao = await this.prisma.situacao.findUnique({ where: { id }, include: INCLUDE_SITUACAO });
            if (!situacao) {
                throw new NotFoundException(`Situação com ID ${id} não encontrada.`);
            }
            return situacao;
        } catch (erro) {
            throw erro;
        }
    }

    async situacaoCadastrar(data: ISituacao) {
        try {
            await this.validarCategoria(data.categoriaId);
            const existente = await this.prisma.situacao.findUnique({ where: { nome: data.nome } });

            if (existente) {
                if (!existente.ativo) {
                    return await this.prisma.situacao.update({
                        where: { id: existente.id },
                        data: { ativo: true, cor: data.cor ?? existente.cor, categoriaId: data.categoriaId },
                        include: INCLUDE_SITUACAO,
                    });
                }
                throw new ConflictException(`Situação com o nome '${data.nome}' já existe.`);
            }

            return await this.prisma.situacao.create({
                data: {
                    nome: data.nome,
                    cor: data.cor ?? '#000000',
                    categoriaId: data.categoriaId,
                    ativo: data.ativo ?? true,
                },
                include: INCLUDE_SITUACAO,
            });
        } catch (erro) {
            throw erro;
        }
    }

    async situacaoAtualizar(id: number, data: ISituacaoParcial) {
        try {
            await this.situacaoBuscarPorId(id);
            if (data.categoriaId !== undefined) await this.validarCategoria(data.categoriaId);

            if (data.nome) {
                const existente = await this.prisma.situacao.findUnique({ where: { nome: data.nome } });
                if (existente && existente.id !== id) {
                    throw new ConflictException(`Situação com o nome '${data.nome}' já existe.`);
                }
            }

            return await this.prisma.situacao.update({
                where: { id },
                data: {
                    ...(data.nome && { nome: data.nome }),
                    ...(data.cor && { cor: data.cor }),
                    ...(data.categoriaId !== undefined && { categoriaId: data.categoriaId }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                },
                include: INCLUDE_SITUACAO,
            });
        } catch (erro) {
            throw erro;
        }
    }

    async situacaoDeletar(id: number) {
        try {
            await this.situacaoBuscarPorId(id);
            await this.prisma.situacao.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarCategoria(categoriaId: number) {
        const categoria = await this.prisma.categoriaSituacao.findUnique({ where: { id: categoriaId }, select: { id: true } });
        if (!categoria) {
            throw new NotFoundException(`Categoria de situação com ID ${categoriaId} não encontrada.`);
        }
    }
}
