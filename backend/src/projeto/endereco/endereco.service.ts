import { Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IEndereco {
    @ApiProperty({ description: 'CEP (8 dígitos numéricos)', example: '01310100' })
    @IsString()
    @Matches(/^\d{8}$/, { message: 'cep deve conter 8 dígitos numéricos' })
    cep!: string;

    @ApiProperty({ description: 'Sigla da UF', example: 'SP' })
    @IsString()
    @Length(2, 2)
    estado!: string;

    @ApiProperty({ description: 'Cidade', example: 'São Paulo' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    cidade!: string;

    @ApiProperty({ description: 'Bairro', example: 'Bela Vista' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    bairro!: string;

    @ApiProperty({ description: 'Logradouro (Rua, Avenida, etc.)', example: 'Avenida Paulista' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    logradouro!: string;

    @ApiProperty({ description: 'Número predial', example: '1000' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    numero!: string;

    @ApiPropertyOptional({ description: 'Complemento do endereço', example: 'Apto 12', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    complemento?: string | null;

    @ApiPropertyOptional({ description: 'Indica se o endereço está ativo', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'ID de cliente opcional para vincular como imóvel imediatamente', example: 1 })
    @IsOptional()
    @IsInt()
    clienteId?: number;
}

export class IEnderecoParcial extends PartialType(IEndereco) { }

export class IImovelCliente {
    @ApiProperty({ description: 'ID do cliente', example: 1 })
    @IsInt()
    clienteId!: number;

    @ApiProperty({ description: 'ID do endereço', example: 1 })
    @IsInt()
    enderecoId!: number;

    @ApiPropertyOptional({ description: 'Indica se o vínculo está ativo', default: true })
    @IsOptional()
    @IsBoolean()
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

    async enderecoAtualiza(id: number, data: IEnderecoParcial) {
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
