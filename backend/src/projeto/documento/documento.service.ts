import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IDocumento {
    @ApiPropertyOptional({ description: 'ID do documento' })
    id?: number;

    @ApiProperty({ description: 'Descrição ou nome do documento' })
    descricao!: string;

    @ApiProperty({ description: 'Caminho físico ou URI onde o documento está localizado' })
    localizado!: string;

    @ApiPropertyOptional({ description: 'ID do cliente vinculado' })
    clienteId?: number;

    @ApiPropertyOptional({ description: 'ID do imóvel vinculado' })
    imovelId?: number;

    @ApiPropertyOptional({ description: 'ID da Ordem de Serviço vinculada' })
    ordemDeServicoId?: number;

    @ApiPropertyOptional({ description: 'ID da Pessoa Física vinculada' })
    pfId?: number;

    @ApiPropertyOptional({ description: 'ID da Pessoa Jurídica vinculada' })
    pjId?: number;

    @ApiPropertyOptional({ description: 'Data de criação' })
    dataCriacao?: Date;

    @ApiPropertyOptional({ description: 'Data da última atualização' })
    dataAtualizado?: Date;
}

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
                await tx.documentoOS.create({
                    data: {
                        ordemDeServicoId: data.ordemDeServicoId,
                        documentoId: doc.id,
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

    async documentoAtualiza(id: number, data: IDocumento) {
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
