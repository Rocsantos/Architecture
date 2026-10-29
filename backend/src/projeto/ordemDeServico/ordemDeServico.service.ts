import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IOrdemDeServico {
    @ApiPropertyOptional({ description: 'ID da ordem de serviço' })
    id?: number;

    @ApiProperty({ description: 'ID UUID do usuário responsável' })
    responsavelId!: string;

    @ApiProperty({ description: 'ID UUID do usuário revisor' })
    revisorId!: string;

    @ApiPropertyOptional({ description: 'ID da situação atual da OS' })
    situacaoId?: number;

    @ApiProperty({ description: 'Título da ordem de serviço' })
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada da ordem de serviço' })
    descricao?: string;

    @ApiPropertyOptional({ description: 'Indica se a OS está ativa', default: true })
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'Data de criação da OS' })
    dataCriacao?: Date;

    @ApiPropertyOptional({ description: 'Data de recebimento' })
    dataRecebido?: Date;

    @ApiPropertyOptional({ description: 'Data de finalização' })
    dataFinalizacao?: Date;

    @ApiProperty({ description: 'Data limite / prazo de entrega da OS' })
    dataPrazo!: Date;
}

@Injectable()
export class OrdemDeServicoService {
    constructor(private readonly prisma: PrismaService) { }

    async ordemDeServicoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, ordensDeServico] = await Promise.all([
            this.prisma.ordemDeServico.count({ where: { ativo: true } }),
            this.prisma.ordemDeServico.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    responsavel: { select: { id: true, username: true, email: true } },
                    revisor: { select: { id: true, username: true, email: true } },
                    situacao: true,
                    servicos: { include: { tipoServico: true } },
                    linhaDoTempo: { include: { etapa: true } },
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            ordensDeServico,
        };
    }

    async ordemDeServicoBuscarPorId(id: number) {
        const os = await this.prisma.ordemDeServico.findUnique({
            where: { id },
            include: {
                responsavel: { select: { id: true, username: true, email: true } },
                revisor: { select: { id: true, username: true, email: true } },
                situacao: true,
                servicos: { include: { tipoServico: true } },
                linhaDoTempo: { include: { etapa: true } },
                documentos: { include: { documento: true } },
            },
        });

        if (!os) {
            throw new NotFoundException(`Ordem de Serviço com ID ${id} não encontrada.`);
        }

        return os;
    }

    async ordemDeServicoCadastrar(data: IOrdemDeServico) {
        return this.prisma.ordemDeServico.create({
            data: {
                responsavelId: data.responsavelId,
                revisorId: data.revisorId,
                situacaoId: data.situacaoId,
                titulo: data.titulo,
                descricao: data.descricao,
                ativo: data.ativo ?? true,
                dataPrazo: new Date(data.dataPrazo),
                dataRecebido: data.dataRecebido ? new Date(data.dataRecebido) : null,
                dataFinalizacao: data.dataFinalizacao ? new Date(data.dataFinalizacao) : null,
            },
            include: {
                responsavel: { select: { id: true, username: true, email: true } },
                revisor: { select: { id: true, username: true, email: true } },
                situacao: true,
            },
        });
    }

    async ordemDeServicoAtualiza(id: number, data: IOrdemDeServico) {
        await this.ordemDeServicoBuscarPorId(id);

        return this.prisma.ordemDeServico.update({
            where: { id },
            data: {
                ...(data.responsavelId && { responsavelId: data.responsavelId }),
                ...(data.revisorId && { revisorId: data.revisorId }),
                ...(data.situacaoId !== undefined && { situacaoId: data.situacaoId }),
                ...(data.titulo && { titulo: data.titulo }),
                ...(data.descricao !== undefined && { descricao: data.descricao }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
                ...(data.dataPrazo && { dataPrazo: new Date(data.dataPrazo) }),
                ...(data.dataRecebido !== undefined && {
                    dataRecebido: data.dataRecebido ? new Date(data.dataRecebido) : null,
                }),
                ...(data.dataFinalizacao !== undefined && {
                    dataFinalizacao: data.dataFinalizacao ? new Date(data.dataFinalizacao) : null,
                }),
            },
            include: {
                responsavel: { select: { id: true, username: true, email: true } },
                revisor: { select: { id: true, username: true, email: true } },
                situacao: true,
            },
        });
    }

    async ordemDeServicoDeletar(id: number) {
        await this.ordemDeServicoBuscarPorId(id);

        await this.prisma.ordemDeServico.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Ordem de Serviço desativada com sucesso.' };
    }
}
