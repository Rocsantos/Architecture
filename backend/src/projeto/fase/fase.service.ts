import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IFase {
    @ApiProperty({ description: 'Nome da fase, único no escritório', example: 'Anteprojeto' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    nome!: string;

    @ApiPropertyOptional({ description: 'Posição da coluna no fluxograma. Padrão: depois da última', example: 2 })
    @IsOptional()
    @IsInt()
    @Min(0)
    ordem?: number;

    @ApiPropertyOptional({ description: 'Indica se a fase está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class IFaseParcial extends PartialType(IFase) { }

export interface IFaseFiltro {
    /** Parte do nome */
    nome?: string;
}

/** Fases ativas, da primeira coluna para a última */
export const ORDEM_FASES = [{ ordem: 'asc' }, { id: 'asc' }] satisfies Prisma.FaseOrderByWithRelationInput[];

@Injectable()
export class FaseService {
    constructor(private readonly prisma: PrismaService) { }

    async faseBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IFaseFiltro = {}) {
        try {
            const nome = filtros.nome?.trim();
            const where: Prisma.FaseWhereInput = { ativo: true, ...(nome && { nome: { contains: nome } }) };
            const [total, fases] = await Promise.all([
                this.prisma.fase.count({ where }),
                this.prisma.fase.findMany({ where, skip: (pagina - 1) * tamanho, take: tamanho, orderBy: ORDEM_FASES }),
            ]);
            return { total, pagina, tamanho, fases };
        } catch (erro) {
            throw erro;
        }
    }

    async faseBuscarPorId(id: number) {
        try {
            const fase = await this.prisma.fase.findUnique({ where: { id } });
            if (!fase) {
                throw new NotFoundException(`Fase com ID ${id} não encontrada.`);
            }
            return fase;
        } catch (erro) {
            throw erro;
        }
    }

    /** Uma fase desativada com o mesmo nome é reativada, na ordem informada ou onde estava. */
    async faseCadastrar(data: IFase) {
        try {
            const nome = data.nome.trim();
            const existente = await this.prisma.fase.findUnique({ where: { nome } });
            if (existente?.ativo) {
                throw new ConflictException(`Fase com o nome '${nome}' já existe.`);
            }
            if (existente) {
                return await this.prisma.fase.update({
                    where: { id: existente.id },
                    data: { ativo: true, ...(data.ordem !== undefined && { ordem: data.ordem }) },
                });
            }
            const ultima = await this.prisma.fase.aggregate({ _max: { ordem: true } });
            return await this.prisma.fase.create({
                data: { nome, ordem: data.ordem ?? (ultima._max.ordem ?? 0) + 1, ativo: data.ativo ?? true },
            });
        } catch (erro) {
            throw erro;
        }
    }

    async faseAtualizar(id: number, data: IFaseParcial) {
        try {
            await this.faseBuscarPorId(id);
            const nome = data.nome?.trim();
            if (nome) {
                const existente = await this.prisma.fase.findUnique({ where: { nome } });
                if (existente && existente.id !== id) {
                    throw new ConflictException(`Fase com o nome '${nome}' já existe.`);
                }
            }
            return await this.prisma.fase.update({
                where: { id },
                data: {
                    ...(nome && { nome }),
                    ...(data.ordem !== undefined && { ordem: data.ordem }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                },
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa a fase. Etapas e linhas do tempo que já estão nela continuam na coluna. */
    async faseDeletar(id: number) {
        try {
            await this.faseBuscarPorId(id);
            await this.prisma.fase.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }
}
