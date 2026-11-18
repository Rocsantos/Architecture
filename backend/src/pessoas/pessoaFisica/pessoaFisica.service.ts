import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Length, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { validarMeioContato } from '../meioContato.js';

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

    @ApiPropertyOptional({ description: 'Canal do contato da pessoa. Lista em GET /lead/meios-contato', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    meioContatoId?: number | null;

    @ApiPropertyOptional({ description: 'Número, e-mail ou perfil da pessoa no canal', example: '11987654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    contato?: string | null;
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
        await validarMeioContato(this.prisma, data.meioContatoId);

        const pf = await this.prisma.pessoaFisica.create({
            data: {
                cpf: data.cpf,
                nome: data.nome,
                copiaCpf: data.copiaCpf ?? false,
                dataNascimento,
                estadoCivilId: data.estadoCivilId,
                meioContatoId: data.meioContatoId ?? null,
                contato: data.contato?.trim() || null,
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
        await validarMeioContato(this.prisma, data.meioContatoId);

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
                ...(data.meioContatoId !== undefined && { meioContatoId: data.meioContatoId }),
                ...(data.contato !== undefined && { contato: data.contato?.trim() || null }),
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

/** Campos da PF e do RG no formato do Prisma. Só entra o que veio no DTO. */
function camposPessoaFisica(data: IPessoaFisicaParcial) {
    const rg = data.rg && {
        rg: data.rg.rg,
        copiaRg: data.rg.copiaRg ?? false,
        uf: data.rg.uf,
        orgao: data.rg.orgao,
        dataEmissao: new Date(data.rg.dataEmissao),
    };
    return {
        rg,
        campos: {
            ...(data.cpf !== undefined && { cpf: data.cpf }),
            ...(data.nome !== undefined && { nome: data.nome }),
            ...(data.copiaCpf !== undefined && { copiaCpf: data.copiaCpf }),
            ...(data.dataNascimento !== undefined && { dataNascimento: data.dataNascimento ? new Date(data.dataNascimento) : null }),
            ...(data.estadoCivilId !== undefined && { estadoCivilId: data.estadoCivilId }),
            ...(data.meioContatoId !== undefined && { meioContatoId: data.meioContatoId }),
            ...(data.contato !== undefined && { contato: data.contato?.trim() || null }),
        },
    };
}

/**
 * Grava a PF dentro da transação de quem chama e devolve o id.
 * Com `id`, atualiza essa PF. Sem `id`, procura pelo CPF: atualiza a que existe ou cria uma nova.
 * Usado no cadastro do cliente e do representante da empresa (ADR 010).
 */
export async function salvarPessoaFisica(tx: Prisma.TransactionClient, data: IPessoaFisica, id?: number | null): Promise<number> {
    const existente = await tx.pessoaFisica.findUnique({ where: { cpf: data.cpf }, select: { id: true } });
    if (id && existente && existente.id !== id) {
        throw new ConflictException(`CPF ${data.cpf} já está em uso por outra pessoa física.`);
    }
    const alvo = id ?? existente?.id;
    await validarMeioContato(tx, data.meioContatoId);
    const { rg, campos } = camposPessoaFisica(data);

    if (alvo) {
        await tx.pessoaFisica.update({
            where: { id: alvo },
            data: { ...campos, ...(rg && { rg: { upsert: { create: rg, update: rg } } }) },
        });
        return alvo;
    }
    const criada = await tx.pessoaFisica.create({
        data: { cpf: data.cpf, nome: data.nome, ...campos, ...(rg && { rg: { create: rg } }) },
        select: { id: true },
    });
    return criada.id;
}
