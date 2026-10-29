import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IServico {
    @ApiPropertyOptional({ description: 'ID do serviço prestado na OS' })
    id?: number;

    @ApiProperty({ description: 'ID da Ordem de Serviço vinculada' })
    ordemDeServicoId!: number;

    @ApiProperty({ description: 'ID do Tipo de Serviço associado' })
    tipoServicoId!: number;

    @ApiPropertyOptional({ description: 'Observações sobre o serviço' })
    observacao?: string;

    @ApiPropertyOptional({ description: 'Indica se o serviço está ativo', default: true })
    ativo?: boolean;
}

@Injectable()
export class ServicoService {
    constructor(private readonly prisma: PrismaService) { }

    async servicoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, servicos] = await Promise.all([
            this.prisma.servico.count({ where: { ativo: true } }),
            this.prisma.servico.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    ordemDeServico: true,
                    tipoServico: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            servicos,
        };
    }

    async servicoBuscarPorId(id: number) {
        const servico = await this.prisma.servico.findUnique({
            where: { id },
            include: {
                ordemDeServico: true,
                tipoServico: true,
            },
        });

        if (!servico) {
            throw new NotFoundException(`Serviço com ID ${id} não encontrado.`);
        }

        return servico;
    }

    async servicoCadastrar(data: IServico) {
        return this.prisma.servico.create({
            data: {
                ordemDeServicoId: data.ordemDeServicoId,
                tipoServicoId: data.tipoServicoId,
                observacao: data.observacao,
                ativo: data.ativo ?? true,
            },
            include: {
                ordemDeServico: true,
                tipoServico: true,
            },
        });
    }

    async servicoAtualiza(id: number, data: IServico) {
        await this.servicoBuscarPorId(id);

        return this.prisma.servico.update({
            where: { id },
            data: {
                ...(data.ordemDeServicoId && { ordemDeServicoId: data.ordemDeServicoId }),
                ...(data.tipoServicoId && { tipoServicoId: data.tipoServicoId }),
                ...(data.observacao !== undefined && { observacao: data.observacao }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
            },
            include: {
                ordemDeServico: true,
                tipoServico: true,
            },
        });
    }

    async servicoDeletar(id: number) {
        await this.servicoBuscarPorId(id);

        await this.prisma.servico.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Serviço desativado com sucesso.' };
    }
}
