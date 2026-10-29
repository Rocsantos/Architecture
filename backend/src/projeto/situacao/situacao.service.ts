import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ISituacao {
    @ApiPropertyOptional({ description: 'ID da situação' })
    id?: number;

    @ApiProperty({ description: 'Nome descritivo da situação (ex: Em Andamento, Concluído)' })
    nome!: string;

    @ApiPropertyOptional({ description: 'Cor hexadecimal representativa', default: '#000000' })
    cor?: string;

    @ApiPropertyOptional({ description: 'Indica se a situação está ativa', default: true })
    ativo?: boolean;
}

@Injectable()
export class SituacaoService {
    constructor(private readonly prisma: PrismaService) { }

    async situacaoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, situacoes] = await Promise.all([
            this.prisma.situacao.count({ where: { ativo: true } }),
            this.prisma.situacao.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            situacoes,
        };
    }

    async situacaoBuscarPorId(id: number) {
        const situacao = await this.prisma.situacao.findUnique({
            where: { id },
            include: {
                ordensDeServico: true,
            },
        });

        if (!situacao) {
            throw new NotFoundException(`Situação com ID ${id} não encontrada.`);
        }

        return situacao;
    }

    async situacaoCadastrar(data: ISituacao) {
        const existente = await this.prisma.situacao.findUnique({
            where: { nome: data.nome },
        });

        if (existente) {
            if (!existente.ativo) {
                return this.prisma.situacao.update({
                    where: { id: existente.id },
                    data: {
                        ativo: true,
                        cor: data.cor ?? existente.cor,
                    },
                });
            }
            throw new ConflictException(`Situação com o nome '${data.nome}' já existe.`);
        }

        return this.prisma.situacao.create({
            data: {
                nome: data.nome,
                cor: data.cor ?? '#000000',
                ativo: data.ativo ?? true,
            },
        });
    }

    async situacaoAtualiza(id: number, data: ISituacao) {
        await this.situacaoBuscarPorId(id);

        if (data.nome) {
            const existente = await this.prisma.situacao.findUnique({
                where: { nome: data.nome },
            });
            if (existente && existente.id !== id) {
                throw new ConflictException(`Situação com o nome '${data.nome}' já existe.`);
            }
        }

        return this.prisma.situacao.update({
            where: { id },
            data: {
                ...(data.nome && { nome: data.nome }),
                ...(data.cor && { cor: data.cor }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
            },
        });
    }

    async situacaoDeletar(id: number) {
        await this.situacaoBuscarPorId(id);

        await this.prisma.situacao.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Situação desativada com sucesso.' };
    }
}
