import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IDocumento {
    @ApiProperty({ description: 'Descrição ou nome do documento', example: 'Cópia do CPF' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    descricao!: string;

    @ApiProperty({ description: 'Caminho físico ou UNC onde o documento está localizado', example: String.raw`\\servidor\Clientes\42 - Maria\CPF_1730000000000.pdf` })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    localizado!: string;

    @ApiPropertyOptional({ description: 'ID do cliente vinculado', example: 1 })
    @IsOptional()
    @IsInt()
    clienteId?: number;

    @ApiPropertyOptional({ description: 'ID do imóvel vinculado', example: 1 })
    @IsOptional()
    @IsInt()
    imovelId?: number;

    @ApiPropertyOptional({ description: 'ID da Ordem de Serviço vinculada', example: 1 })
    @IsOptional()
    @IsInt()
    ordemDeServicoId?: number;

    @ApiPropertyOptional({ description: 'ID da Pessoa Física vinculada', example: 1 })
    @IsOptional()
    @IsInt()
    pfId?: number;

    @ApiPropertyOptional({ description: 'ID da Pessoa Jurídica vinculada', example: 1 })
    @IsOptional()
    @IsInt()
    pjId?: number;
}

export class IDocumentoParcial extends PartialType(IDocumento) { }

@Injectable()
export class DocumentoService {
    constructor(private readonly prisma: PrismaService) { }

    async documentoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, documentos] = await Promise.all([
            this.prisma.documento.count(),
            this.prisma.documento.findMany({
                skip,
                take: tamanho,
                include: {
                    clientes: { include: { cliente: true } },
                    imoveis: { include: { imovel: true } },
                    ordemDeServicos: { include: { ordemDeServico: true } },
                    pf: { include: { pf: true } },
                    pj: { include: { pj: true } },
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            documentos,
        };
    }

    async documentoBuscarPorId(id: number) {
        const documento = await this.prisma.documento.findUnique({
            where: { id },
            include: {
                clientes: { include: { cliente: true } },
                imoveis: { include: { imovel: true } },
                ordemDeServicos: { include: { ordemDeServico: true } },
                pf: { include: { pf: true } },
                pj: { include: { pj: true } },
            },
        });

        if (!documento) {
            throw new NotFoundException(`Documento com ID ${id} não encontrado.`);
        }

        return documento;
    }

    async documentoBuscarPorCliente(clienteId: number) {
        return this.prisma.documento.findMany({
            where: {
                clientes: { some: { clienteId } },
            },
        });
    }

    /**
     * Registra o documento no banco. O arquivo físico já foi salvo na rede
     * pelo cliente Tauri antes desta chamada.
     * O campo `localizado` deve conter o caminho UNC completo retornado pelo Tauri.
     */
    async documentoCadastrar(data: IDocumento) {
        return this.prisma.$transaction(async (tx: any) => {
            const doc = await tx.documento.create({
                data: {
                    descricao: data.descricao,
                    localizado: data.localizado,
                },
            });

            if (data.clienteId) {
                await tx.documentoCliente.create({
                    data: {
                        clienteId: data.clienteId,
                        documentoId: doc.id,
                    },
                });
            }

            if (data.imovelId) {
                await tx.documentoImovel.create({
                    data: {
                        imovelId: data.imovelId,
                        documentoId: doc.id,
                    },
                });
            }

            if (data.ordemDeServicoId) {
                // Pela rota genérica, o documento da OS entra como Entrada. Saída e revisão: POST /os/:id/documentos (ADR 014)
                const entrada = await tx.categoriaDocumentoOS.findUniqueOrThrow({ where: { codigo: 'ENTRADA' } });
                await tx.documentoOS.create({
                    data: {
                        ordemDeServicoId: data.ordemDeServicoId,
                        documentoId: doc.id,
                        categoriaId: entrada.id,
                    },
                });
            }

            if (data.pfId) {
                await tx.documentoPF.create({
                    data: {
                        pfId: data.pfId,
                        documentoId: doc.id,
                    },
                });
            }

            if (data.pjId) {
                await tx.documentoPJ.create({
                    data: {
                        pjId: data.pjId,
                        documentoId: doc.id,
                    },
                });
            }

            return tx.documento.findUnique({
                where: { id: doc.id },
                include: {
                    clientes: true,
                    imoveis: true,
                    ordemDeServicos: true,
                    pf: true,
                    pj: true,
                },
            });
        });
    }

    async documentoAtualiza(id: number, data: IDocumentoParcial) {
        await this.documentoBuscarPorId(id);

        return this.prisma.documento.update({
            where: { id },
            data: {
                ...(data.descricao && { descricao: data.descricao }),
                ...(data.localizado && { localizado: data.localizado }),
            },
        });
    }

    async documentoDeletar(id: number) {
        await this.documentoBuscarPorId(id);

        await this.prisma.$transaction(async (tx: any) => {
            await tx.documentoCliente.deleteMany({ where: { documentoId: id } });
            await tx.documentoImovel.deleteMany({ where: { documentoId: id } });
            await tx.documentoOS.deleteMany({ where: { documentoId: id } });
            await tx.documentoPF.deleteMany({ where: { documentoId: id } });
            await tx.documentoPJ.deleteMany({ where: { documentoId: id } });
            await tx.documento.delete({ where: { id } });
        });

        return { message: 'Documento deletado com sucesso.' };
    }
}
