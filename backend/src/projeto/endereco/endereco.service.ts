import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IEndereco {
    @ApiPropertyOptional({ description: 'ID do endereço' })
    id?: number;

    @ApiProperty({ description: 'CEP (8 dígitos numéricos)' })
    cep!: string;

    @ApiProperty({ description: 'Sigla da UF (ex: SP)' })
    estado!: string;

    @ApiProperty({ description: 'Cidade' })
    cidade!: string;

    @ApiProperty({ description: 'Bairro' })
    bairro!: string;

    @ApiProperty({ description: 'Logradouro (Rua, Avenida, etc.)' })
    logradouro!: string;

    @ApiProperty({ description: 'Número predial' })
    numero!: string;

    @ApiPropertyOptional({ description: 'Complemento do endereço' })
    complemento?: string;

    @ApiPropertyOptional({ description: 'Indica se o endereço está ativo', default: true })
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'ID de cliente opcional para vincular como imóvel imediatamente' })
    clienteId?: number;

    @ApiPropertyOptional({ description: 'Data de criação' })
    criadoEm?: Date;

    @ApiPropertyOptional({ description: 'Data da última atualização' })
    atualizadoEm?: Date;
}

export class IImovelCliente {
    @ApiPropertyOptional({ description: 'ID do vínculo imóvel-cliente' })
    id?: number;

    @ApiProperty({ description: 'ID do cliente' })
    clienteId!: number;

    @ApiProperty({ description: 'ID do endereço' })
    enderecoId!: number;

    @ApiPropertyOptional({ description: 'Indica se o vínculo está ativo', default: true })
    ativo?: boolean;
}

@Injectable()
export class EnderecoService {
    constructor(private readonly prisma: PrismaService) { }

    async enderecoBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, enderecos] = await Promise.all([
            this.prisma.endereco.count({ where: { ativo: true } }),
            this.prisma.endereco.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    imovel: {
                        include: { cliente: true },
                    },
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            enderecos,
        };
    }

    async enderecoBuscarPorId(id: number) {
        const endereco = await this.prisma.endereco.findUnique({
            where: { id },
            include: {
                imovel: {
                    include: { cliente: true, documentos: true },
                },
            },
        });

        if (!endereco) {
            throw new NotFoundException(`Endereço com ID ${id} não encontrado.`);
        }

        return endereco;
    }

    async enderecoCadastrar(data: IEndereco) {
        const enderecoCriado = await this.prisma.endereco.create({
            data: {
                cep: data.cep,
                estado: data.estado,
                cidade: data.cidade,
                bairro: data.bairro,
                logradouro: data.logradouro,
                numero: data.numero,
                complemento: data.complemento,
                ativo: data.ativo ?? true,
            },
        });

        if (data.clienteId) {
            await this.prisma.imovelCliente.create({
                data: {
                    clienteId: data.clienteId,
                    enderecoId: enderecoCriado.id,
                },
            });
        }

        return this.enderecoBuscarPorId(enderecoCriado.id);
    }

    async enderecoAtualiza(id: number, data: IEndereco) {
        await this.enderecoBuscarPorId(id);

        return this.prisma.endereco.update({
            where: { id },
            data: {
                ...(data.cep && { cep: data.cep }),
                ...(data.estado && { estado: data.estado }),
                ...(data.cidade && { cidade: data.cidade }),
                ...(data.bairro && { bairro: data.bairro }),
                ...(data.logradouro && { logradouro: data.logradouro }),
                ...(data.numero && { numero: data.numero }),
                ...(data.complemento !== undefined && { complemento: data.complemento }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
            },
        });
    }

    async enderecoDeletar(id: number) {
        await this.enderecoBuscarPorId(id);

        await this.prisma.endereco.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Endereço desativado com sucesso.' };
    }

    async enderecoVincularImovel(data: IImovelCliente) {
        return this.prisma.imovelCliente.create({
            data: {
                clienteId: data.clienteId,
                enderecoId: data.enderecoId,
                ativo: data.ativo ?? true,
            },
            include: {
                cliente: true,
                endereco: true,
            },
        });
    }

    async enderecoBuscarImoveisPorCliente(clienteId: number) {
        return this.prisma.imovelCliente.findMany({
            where: { clienteId, ativo: true },
            include: {
                endereco: true,
                documentos: true,
            },
        });
    }
}
