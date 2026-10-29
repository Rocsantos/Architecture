import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IPessoaJuridica {
    @ApiPropertyOptional({ description: 'ID da pessoa jurídica' })
    id?: number;

    @ApiProperty({ description: 'ID da pessoa física representante' })
    representanteId!: number;

    @ApiProperty({ description: 'CNPJ da empresa (apenas números ou formatado)' })
    cnpj!: string;

    @ApiPropertyOptional({ description: 'Cópia do CNPJ anexada', default: false })
    copiaCnpj?: boolean;

    @ApiPropertyOptional({ description: 'Inscrição Municipal' })
    inscricaoMunicipal?: string;

    @ApiPropertyOptional({ description: 'Cópia da Inscrição Municipal anexada', default: false })
    copiaInscricao?: boolean;

    @ApiProperty({ description: 'Razão Social' })
    razaoSocial!: string;

    @ApiPropertyOptional({ description: 'Nome Fantasia' })
    nomeFantasia?: string;

    @ApiPropertyOptional({ description: 'Ramo de atividade' })
    ramoAtividade?: string;

    @ApiPropertyOptional({ description: 'Cargo do representante na empresa' })
    representanteCargo?: string;

    @ApiPropertyOptional({ description: 'Data de criação' })
    criadoEm?: Date;

    @ApiPropertyOptional({ description: 'Data da última atualização' })
    atualizadoEm?: Date;
}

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

        const existingPJ = await this.prisma.pessoaJuridica.findUnique({
            where: { cnpj: data.cnpj },
        });

        if (existingPJ) {
            throw new ConflictException('Pessoa Jurídica com este CNPJ já cadastrada.');
        }

        const existingRep = await this.prisma.pessoaJuridica.findUnique({
            where: { representanteId: data.representanteId },
        });

        if (existingRep) {
            throw new ConflictException('Representante já vinculado a outra Pessoa Jurídica.');
        }

        const pj = await this.prisma.pessoaJuridica.create({
            data: {
                representanteId: data.representanteId,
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

    async pessoaJuridicaAtualiza(id: number, data: IPessoaJuridica) {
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
