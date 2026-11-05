import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Length, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IRg {
    @ApiProperty({ description: 'Número do RG', example: '123456789' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    rg!: string;

    @ApiPropertyOptional({ description: 'Cópia do RG anexada', default: false })
    @IsOptional()
    @IsBoolean()
    copiaRg?: boolean;

    @ApiProperty({ description: 'UF de emissão do RG', example: 'SP' })
    @IsString()
    @Length(2, 2)
    uf!: string;

    @ApiProperty({ description: 'Órgão emissor do RG', example: 'SSP' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    orgao!: string;

    @ApiProperty({ description: 'Data de emissão do RG (ISO 8601)', example: '2015-03-20' })
    @IsDateString()
    dataEmissao!: string;
}

export class IPessoaFisica {
    @ApiProperty({ description: 'CPF da pessoa física (apenas números ou formatado)', example: '12345678901' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(14)
    cpf!: string;

    @ApiPropertyOptional({ description: 'Cópia do CPF anexada', default: false })
    @IsOptional()
    @IsBoolean()
    copiaCpf?: boolean;

    @ApiProperty({ description: 'Nome completo', example: 'Maria da Silva' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    nome!: string;

    @ApiPropertyOptional({ description: 'Data de nascimento (ISO 8601)', example: '1985-07-14', nullable: true })
    @IsOptional()
    @IsDateString()
    dataNascimento?: string | null;

    @ApiPropertyOptional({ description: 'ID do estado civil', example: 1 })
    @IsOptional()
    @IsInt()
    estadoCivilId?: number;

    @ApiPropertyOptional({ description: 'Dados do RG vinculado', type: () => IRg })
    @IsOptional()
    @ValidateNested()
    @Type(() => IRg)
    rg?: IRg;
}

export class IPessoaFisicaParcial extends PartialType(IPessoaFisica) { }

@Injectable()
export class PessoaFisicaService {
    constructor(private readonly prisma: PrismaService) { }

    async pessoaFisicaBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, pessoas] = await Promise.all([
            this.prisma.pessoaFisica.count(),
            this.prisma.pessoaFisica.findMany({
                skip,
                take: tamanho,
                include: {
                    estadocivil: true,
                    cliente: true,
                    rg: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            pessoas,
        };
    }

    async pessoaFisicaBuscarPorId(id: number) {
        const pf = await this.prisma.pessoaFisica.findUnique({
            where: { id },
            include: {
                estadocivil: true,
                cliente: true,
                rg: true,
                documentos: true,
            },
        });

        if (!pf) {
            throw new NotFoundException(`Pessoa Física com ID ${id} não encontrada.`);
        }

        return pf;
    }

    async pessoaFisicaBuscarPorCPF(cpf: string) {
        const pf = await this.prisma.pessoaFisica.findUnique({
            where: { cpf },
            include: {
                estadocivil: true,
                cliente: true,
                rg: true,
                documentos: true,
            },
        });

        if (!pf) {
            throw new NotFoundException(`Pessoa Física com CPF ${cpf} não encontrada.`);
        }

        return pf;
    }

    async pessoaFisicaCadastrar(data: IPessoaFisica) {
        if (!data || !data.cpf) {
            throw new ConflictException('CPF é obrigatório.');
        }

        const existingPF = await this.prisma.pessoaFisica.findUnique({
            where: { cpf: data.cpf },
        });

        if (existingPF) {
            throw new ConflictException('Pessoa Física com este CPF já cadastrada.');
        }

        const dataNascimento = data.dataNascimento ? new Date(data.dataNascimento) : null;

        const pf = await this.prisma.pessoaFisica.create({
            data: {
                cpf: data.cpf,
                nome: data.nome,
                copiaCpf: data.copiaCpf ?? false,
                dataNascimento,
                estadoCivilId: data.estadoCivilId,
                ...(data.rg && {
                    rg: {
                        create: {
                            rg: data.rg.rg,
                            copiaRg: data.rg.copiaRg ?? false,
                            uf: data.rg.uf,
                            orgao: data.rg.orgao,
                            dataEmissao: new Date(data.rg.dataEmissao),
                        },
                    },
                }),
            },
            include: {
                estadocivil: true,
                rg: true,
            },
        });

        return pf;
    }

    async pessoaFisicaAtualiza(id: number, data: IPessoaFisicaParcial) {
        await this.pessoaFisicaBuscarPorId(id);

        if (data.cpf) {
            const existing = await this.prisma.pessoaFisica.findUnique({
                where: { cpf: data.cpf },
            });
            if (existing && existing.id !== id) {
                throw new ConflictException('CPF já está em uso por outra Pessoa Física.');
            }
        }

        const dataNascimento = data.dataNascimento ? new Date(data.dataNascimento) : undefined;

        return this.prisma.pessoaFisica.update({
            where: { id },
            data: {
                ...(data.cpf && { cpf: data.cpf }),
                ...(data.nome && { nome: data.nome }),
                ...(data.copiaCpf !== undefined && { copiaCpf: data.copiaCpf }),
                ...(dataNascimento !== undefined && { dataNascimento }),
                ...(data.estadoCivilId !== undefined && { estadoCivilId: data.estadoCivilId }),
                ...(data.rg && {
                    rg: {
                        upsert: {
                            create: {
                                rg: data.rg.rg,
                                copiaRg: data.rg.copiaRg ?? false,
                                uf: data.rg.uf,
                                orgao: data.rg.orgao,
                                dataEmissao: new Date(data.rg.dataEmissao),
                            },
                            update: {
                                rg: data.rg.rg,
                                copiaRg: data.rg.copiaRg ?? false,
                                uf: data.rg.uf,
                                orgao: data.rg.orgao,
                                dataEmissao: new Date(data.rg.dataEmissao),
                            },
                        },
                    },
                }),
            },
            include: {
                estadocivil: true,
                rg: true,
            },
        });
    }

    async pessoaFisicaDeletar(id: number) {
        await this.pessoaFisicaBuscarPorId(id);

        // Se houver RG associado, deleta primeiro
        await this.prisma.rg.deleteMany({
            where: { pfId: id },
        });

        await this.prisma.pessoaFisica.delete({
            where: { id },
        });

        return { message: 'Pessoa Física deletada com sucesso.' };
    }
}
