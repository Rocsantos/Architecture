import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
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

export class ILinhaDoTempo {
    @ApiProperty({ description: 'ID da Ordem de Serviço vinculada', example: 1 })
    @IsInt()
    ordemDeServicoId!: number;

    @ApiProperty({ description: 'ID da etapa do serviço', example: 1 })
    @IsInt()
    etapaId!: number;

    @ApiProperty({ description: 'Título do marco na linha do tempo', example: 'Estudo preliminar' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada do status/evolução', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Data de conclusão do marco (ISO 8601). Vazio = etapa pendente.', example: '2026-11-20', nullable: true })
    @IsOptional()
    @IsDateString()
    dataConclusao?: string | null;
}

@Injectable()
export class EtapaService {
    constructor(private readonly prisma: PrismaService) { }

    async etapaBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, etapas] = await Promise.all([
            this.prisma.etapa.count({ where: { ativo: true } }),
            this.prisma.etapa.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    tipoServico: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            etapas,
        };
    }

    async etapaBuscarPorId(id: number) {
        const etapa = await this.prisma.etapa.findUnique({
            where: { id },
            include: {
                tipoServico: true,
                linhasDoTempo: {
                    include: { ordemDeServico: true },
                },
            },
        });

        if (!etapa) {
            throw new NotFoundException(`Etapa com ID ${id} não encontrada.`);
        }

        return etapa;
    }

    async etapaCadastrar(data: IEtapa) {
        return this.prisma.etapa.create({
            data: {
                tipoServicoId: data.tipoServicoId,
                titulo: data.titulo,
                descricao: data.descricao,
                ativo: data.ativo ?? true,
            },
            include: {
                tipoServico: true,
            },
        });
    }

    async etapaAtualiza(id: number, data: IEtapaParcial) {
        await this.etapaBuscarPorId(id);

        return this.prisma.etapa.update({
            where: { id },
            data: {
                ...(data.tipoServicoId && { tipoServicoId: data.tipoServicoId }),
                ...(data.titulo && { titulo: data.titulo }),
                ...(data.descricao !== undefined && { descricao: data.descricao }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
            },
            include: {
                tipoServico: true,
            },
        });
    }

    async etapaDeletar(id: number) {
        await this.etapaBuscarPorId(id);

        await this.prisma.etapa.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Etapa desativada com sucesso.' };
    }

    async etapaCriarLinhaDoTempo(data: ILinhaDoTempo) {
        return this.prisma.linhaDoTempo.create({
            data: {
                ordemDeServicoId: data.ordemDeServicoId,
                etapaId: data.etapaId,
                titulo: data.titulo,
                descricao: data.descricao,
                dataConclusao: data.dataConclusao ? new Date(data.dataConclusao) : null,
            },
            include: {
                etapa: true,
                ordemDeServico: true,
            },
        });
    }

    async etapaBuscarLinhaDoTempoPorOS(ordemDeServicoId: number) {
        return this.prisma.linhaDoTempo.findMany({
            where: { ordemDeServicoId },
            include: {
                etapa: true,
            },
            orderBy: { dataCriacao: 'asc' },
        });
    }
}
