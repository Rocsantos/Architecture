import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ArrayNotEmpty, IsArray, IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IEtapa {
    @ApiProperty({ description: 'ID do tipo de serviço ao qual a etapa pertence', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiProperty({ description: 'Título da etapa do serviço', example: 'Estudo preliminar' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada da etapa', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Indica se a etapa está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class IEtapaParcial extends PartialType(IEtapa) { }

export interface IEtapaFiltro {
    tipoServicoId?: number;
    titulo?: string;
}

export class IEtapaOrdem {
    @ApiProperty({ description: 'ID do tipo de serviço', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiProperty({ description: 'IDs de todas as etapas ativas do tipo, na ordem nova do checklist', example: [3, 1, 2], type: [Number] })
    @IsArray()
    @ArrayNotEmpty()
    @IsInt({ each: true })
    etapaIds!: number[];
}

export class ILinhaDoTempo {
    @ApiProperty({ description: 'ID da Ordem de Serviço vinculada', example: 1 })
    @IsInt()
    ordemDeServicoId!: number;

    @ApiProperty({ description: 'ID da etapa do serviço', example: 1 })
    @IsInt()
    etapaId!: number;

    @ApiProperty({ description: 'Título do item do checklist', example: 'Estudo preliminar' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição do item', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Data de conclusão (ISO 8601). Vazio = item pendente.', example: '2026-11-20', nullable: true })
    @IsOptional()
    @IsDateString()
    dataConclusao?: string | null;
}

const INCLUDE_ETAPA = { tipoServico: { select: { id: true, titulo: true } } } satisfies Prisma.EtapaInclude;

@Injectable()
export class EtapaService {
    constructor(private readonly prisma: PrismaService) { }

    /** Etapas ativas na ordem do checklist: por tipo de serviço e depois pela ordem dentro do tipo */
    async etapaBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IEtapaFiltro = {}) {
        try {
            const where: Prisma.EtapaWhereInput = {
                ativo: true,
                ...(filtros.tipoServicoId && { tipoServicoId: filtros.tipoServicoId }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
            };
            const [total, etapas] = await Promise.all([
                this.prisma.etapa.count({ where }),
                this.prisma.etapa.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ tipoServicoId: 'asc' }, { ordem: 'asc' }, { id: 'asc' }],
                    include: INCLUDE_ETAPA,
                }),
            ]);
            return { total, pagina, tamanho, etapas };
        } catch (erro) {
            throw erro;
        }
    }

    async etapaBuscarPorId(id: number) {
        try {
            const etapa = await this.prisma.etapa.findUnique({ where: { id }, include: INCLUDE_ETAPA });
            if (!etapa) {
                throw new NotFoundException(`Etapa com ID ${id} não encontrada.`);
            }
            return etapa;
        } catch (erro) {
            throw erro;
        }
    }

    /** A etapa nova entra no fim do checklist do tipo. */
    async etapaCadastrar(data: IEtapa) {
        try {
            await this.validarTipoServico(data.tipoServicoId);
            return await this.prisma.etapa.create({
                data: {
                    tipoServicoId: data.tipoServicoId,
                    titulo: data.titulo,
                    descricao: data.descricao,
                    ativo: data.ativo ?? true,
                    ordem: await this.proximaOrdem(data.tipoServicoId),
                },
                include: INCLUDE_ETAPA,
            });
        } catch (erro) {
            throw erro;
        }
    }

    async etapaAtualizar(id: number, data: IEtapaParcial) {
        try {
            const atual = await this.etapaBuscarPorId(id);
            const mudaTipo = data.tipoServicoId !== undefined && data.tipoServicoId !== atual.tipoServicoId;
            if (mudaTipo) await this.validarTipoServico(data.tipoServicoId!);

            return await this.prisma.etapa.update({
                where: { id },
                data: {
                    ...(mudaTipo && { tipoServicoId: data.tipoServicoId, ordem: await this.proximaOrdem(data.tipoServicoId!) }),
                    ...(data.titulo && { titulo: data.titulo }),
                    ...(data.descricao !== undefined && { descricao: data.descricao }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                },
                include: INCLUDE_ETAPA,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Regrava a ordem do checklist do tipo. A lista precisa ter todas as etapas ativas do tipo, sem repetir. */
    async etapaOrdenar(data: IEtapaOrdem) {
        try {
            const atuais = await this.prisma.etapa.findMany({
                where: { tipoServicoId: data.tipoServicoId, ativo: true },
                select: { id: true },
            });
            const ids = new Set(atuais.map(e => e.id));
            const enviados = new Set(data.etapaIds);
            if (enviados.size !== data.etapaIds.length || enviados.size !== ids.size || data.etapaIds.some(id => !ids.has(id))) {
                throw new BadRequestException('Envie todas as etapas ativas do tipo de serviço, cada uma uma vez.');
            }
            await this.prisma.$transaction(
                data.etapaIds.map((id, indice) => this.prisma.etapa.update({ where: { id }, data: { ordem: indice + 1 } })),
            );
            return (await this.etapaBuscarTodos(1, data.etapaIds.length, { tipoServicoId: data.tipoServicoId })).etapas;
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa a etapa. Itens já criados no checklist das OS continuam. */
    async etapaDeletar(id: number) {
        try {
            await this.etapaBuscarPorId(id);
            await this.prisma.etapa.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    async etapaCriarLinhaDoTempo(data: ILinhaDoTempo) {
        try {
            return await this.prisma.linhaDoTempo.create({
                data: {
                    ordemDeServicoId: data.ordemDeServicoId,
                    etapaId: data.etapaId,
                    titulo: data.titulo,
                    descricao: data.descricao,
                    dataConclusao: data.dataConclusao ? new Date(data.dataConclusao) : null,
                },
                include: { etapa: true },
            });
        } catch (erro) {
            if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
                throw new ConflictException('Esta etapa já está no checklist da OS.');
            }
            throw erro;
        }
    }

    async etapaBuscarLinhaDoTempoPorOS(ordemDeServicoId: number) {
        try {
            return await this.prisma.linhaDoTempo.findMany({
                where: { ordemDeServicoId },
                include: { etapa: true },
                orderBy: [{ etapa: { tipoServicoId: 'asc' } }, { etapa: { ordem: 'asc' } }, { id: 'asc' }],
            });
        } catch (erro) {
            throw erro;
        }
    }

    private async validarTipoServico(tipoServicoId: number) {
        const tipo = await this.prisma.tipoServico.findFirst({ where: { id: tipoServicoId, ativo: true }, select: { id: true } });
        if (!tipo) {
            throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
        }
    }

    private async proximaOrdem(tipoServicoId: number) {
        const ultima = await this.prisma.etapa.aggregate({ where: { tipoServicoId }, _max: { ordem: true } });
        return (ultima._max.ordem ?? 0) + 1;
    }
}
