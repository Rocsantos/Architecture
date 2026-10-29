import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IRg {
    @ApiProperty({ description: 'Número do RG' })
    rg!: string;

    @ApiPropertyOptional({ description: 'Cópia do RG anexada', default: false })
    copiaRg?: boolean;

    @ApiProperty({ description: 'UF de emissão do RG (ex: SP)' })
    uf!: string;

    @ApiProperty({ description: 'Órgão emissor do RG (ex: SSP)' })
    orgao!: string;

    @ApiProperty({ description: 'Data de emissão do RG' })
    dataEmissao!: Date;
}

export class IEstadoCivil {
    @ApiPropertyOptional({ description: 'ID do estado civil' })
    id?: number;

    @ApiProperty({ description: 'Descrição do estado civil' })
    desc!: string;
}

export class IPessoaFisica {
    @ApiPropertyOptional({ description: 'ID da pessoa física' })
    id?: number;

    @ApiProperty({ description: 'CPF da pessoa física (apenas números ou formatado)' })
    cpf!: string;

    @ApiPropertyOptional({ description: 'Cópia do CPF anexada', default: false })
    copiaCpf?: boolean;

    @ApiProperty({ description: 'Nome completo' })
    nome!: string;

    @ApiPropertyOptional({ description: 'Data de nascimento' })
    dataNascimento?: Date;

    @ApiPropertyOptional({ description: 'ID do estado civil' })
    estadoCivilId?: number;

    @ApiPropertyOptional({ description: 'Dados do RG vinculado', type: () => IRg })
    rg?: IRg;

    @ApiPropertyOptional({ description: 'Data de criação' })
    criadoEm?: Date;

    @ApiPropertyOptional({ description: 'Data da última atualização' })
    atualizadoEm?: Date;
}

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

    async pessoaFisicaAtualiza(id: number, data: IPessoaFisica) {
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
