import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IPessoaJuridica {
    @ApiPropertyOptional({
        description: 'ID da pessoa física representante. Obrigatório em POST /pj; no cadastro de cliente, vem da PF do cliente.',
        example: 1,
    })
    @IsOptional()
    @IsInt()
    representanteId?: number;

    @ApiProperty({ description: 'CNPJ da empresa (apenas números)', example: '12345678000199' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(14)
    cnpj!: string;

    @ApiPropertyOptional({ description: 'Cópia do CNPJ anexada', default: false })
    @IsOptional()
    @IsBoolean()
    copiaCnpj?: boolean;

    @ApiPropertyOptional({ description: 'Inscrição Municipal', example: '123456', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(15)
    inscricaoMunicipal?: string | null;

    @ApiPropertyOptional({ description: 'Cópia da Inscrição Municipal anexada', default: false })
    @IsOptional()
    @IsBoolean()
    copiaInscricao?: boolean;

    @ApiProperty({ description: 'Razão Social', example: 'Silva Arquitetura Ltda' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    razaoSocial!: string;

    @ApiPropertyOptional({ description: 'Nome Fantasia', example: 'Silva Arq', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    nomeFantasia?: string | null;

    @ApiPropertyOptional({ description: 'Ramo de atividade', example: 'Construção civil', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    ramoAtividade?: string | null;

    @ApiPropertyOptional({ description: 'Cargo do representante na empresa', example: 'Sócio-Administrador', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    representanteCargo?: string | null;
}

export class IPessoaJuridicaParcial extends PartialType(IPessoaJuridica) { }

@Injectable()
export class PessoaJuridicaService {
    constructor(private readonly prisma: PrismaService) { }

    async pessoaJuridicaBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, pessoasJuridicas] = await Promise.all([
            this.prisma.pessoaJuridica.count(),
            this.prisma.pessoaJuridica.findMany({
                skip,
                take: tamanho,
                include: {
                    representante: true,
                    cliente: true,
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            pessoasJuridicas,
        };
    }

    async pessoaJuridicaBuscarPorId(id: number) {
        const pj = await this.prisma.pessoaJuridica.findUnique({
            where: { id },
            include: {
                representante: true,
                cliente: true,
                documentos: true,
            },
        });

        if (!pj) {
            throw new NotFoundException(`Pessoa Jurídica com ID ${id} não encontrada.`);
        }

        return pj;
    }

    async pessoaJuridicaBuscarPorCNPJ(cnpj: string) {
        const pj = await this.prisma.pessoaJuridica.findUnique({
            where: { cnpj },
            include: {
                representante: true,
                cliente: true,
                documentos: true,
            },
        });

        if (!pj) {
            throw new NotFoundException(`Pessoa Jurídica com CNPJ ${cnpj} não encontrada.`);
        }

        return pj;
    }

    async pessoaJuridicaCadastrar(data: IPessoaJuridica) {
        if (!data || !data.cnpj) {
            throw new ConflictException('CNPJ é obrigatório.');
        }

        const representanteId = data.representanteId;
        if (!representanteId) {
            throw new BadRequestException('O representante (Pessoa Física) é obrigatório.');
        }

        const existingPJ = await this.prisma.pessoaJuridica.findUnique({
            where: { cnpj: data.cnpj },
        });

        if (existingPJ) {
            throw new ConflictException('Pessoa Jurídica com este CNPJ já cadastrada.');
        }

        const existingRep = await this.prisma.pessoaJuridica.findUnique({
            where: { representanteId },
        });

        if (existingRep) {
            throw new ConflictException('Representante já vinculado a outra Pessoa Jurídica.');
        }

        const pj = await this.prisma.pessoaJuridica.create({
            data: {
                representanteId,
                cnpj: data.cnpj,
                copiaCnpj: data.copiaCnpj ?? false,
                inscricaoMunicipal: data.inscricaoMunicipal,
                copiaInscricao: data.copiaInscricao ?? false,
                razaoSocial: data.razaoSocial,
                nomeFantasia: data.nomeFantasia,
                ramoAtividade: data.ramoAtividade,
                representanteCargo: data.representanteCargo,
            },
            include: {
                representante: true,
            },
        });

        return pj;
    }

    async pessoaJuridicaAtualiza(id: number, data: IPessoaJuridicaParcial) {
        await this.pessoaJuridicaBuscarPorId(id);

        if (data.cnpj) {
            const existing = await this.prisma.pessoaJuridica.findUnique({
                where: { cnpj: data.cnpj },
            });
            if (existing && existing.id !== id) {
                throw new ConflictException('CNPJ já está em uso por outra Pessoa Jurídica.');
            }
        }

        if (data.representanteId) {
            const existingRep = await this.prisma.pessoaJuridica.findUnique({
                where: { representanteId: data.representanteId },
            });
            if (existingRep && existingRep.id !== id) {
                throw new ConflictException('Representante já vinculado a outra Pessoa Jurídica.');
            }
        }

        return this.prisma.pessoaJuridica.update({
            where: { id },
            data: {
                ...(data.representanteId && { representanteId: data.representanteId }),
                ...(data.cnpj && { cnpj: data.cnpj }),
                ...(data.copiaCnpj !== undefined && { copiaCnpj: data.copiaCnpj }),
                ...(data.inscricaoMunicipal !== undefined && { inscricaoMunicipal: data.inscricaoMunicipal }),
                ...(data.copiaInscricao !== undefined && { copiaInscricao: data.copiaInscricao }),
                ...(data.razaoSocial && { razaoSocial: data.razaoSocial }),
                ...(data.nomeFantasia !== undefined && { nomeFantasia: data.nomeFantasia }),
                ...(data.ramoAtividade !== undefined && { ramoAtividade: data.ramoAtividade }),
                ...(data.representanteCargo !== undefined && { representanteCargo: data.representanteCargo }),
            },
            include: {
                representante: true,
            },
        });
    }

    async pessoaJuridicaDeletar(id: number) {
        await this.pessoaJuridicaBuscarPorId(id);

        await this.prisma.pessoaJuridica.delete({
            where: { id },
        });

        return { message: 'Pessoa Jurídica deletada com sucesso.' };
    }
}
