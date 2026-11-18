import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { validarMeioContato } from '../meioContato.js';
import { IPessoaFisica, salvarPessoaFisica } from '../pessoaFisica/pessoaFisica.service.js';

export class IPessoaJuridica {
    @ApiPropertyOptional({
        description: 'ID da pessoa física que representa a empresa. `null` remove o representante. Ignorado se `representante` vier preenchido',
        example: 1,
        nullable: true,
    })
    @IsOptional()
    @IsInt()
    representanteId?: number | null;

    @ApiPropertyOptional({
        description: 'Representante que não é o cliente. Se o CPF já existe, usa a pessoa cadastrada e atualiza os dados',
        type: () => IPessoaFisica,
    })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaFisica)
    representante?: IPessoaFisica;

    @ApiProperty({ description: 'CNPJ da empresa (apenas números)', example: '12345678000199' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(14)
    cnpj!: string;

    @ApiPropertyOptional({ description: 'Cópia do CNPJ anexada', default: false })
    @IsOptional()
    @IsBoolean()
    copiaCnpj?: boolean;

    @ApiPropertyOptional({ description: 'Número de registro do contrato social na Junta Comercial (NIRE)', example: '35212345678', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(31)
    contratoSocial?: string | null;

    @ApiPropertyOptional({ description: 'Cópia do contrato social anexada. O cartório pede o documento no registro de imóveis', default: false })
    @IsOptional()
    @IsBoolean()
    copiaContratoSocial?: boolean;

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

    @ApiPropertyOptional({ description: 'Nome da pessoa de contato na empresa', example: 'Joana (financeiro)', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    contatoNome?: string | null;

    @ApiPropertyOptional({ description: 'Canal do contato. Lista em GET /lead/meios-contato', example: 3, nullable: true })
    @IsOptional()
    @IsInt()
    meioContatoId?: number | null;

    @ApiPropertyOptional({ description: 'Número, e-mail ou perfil da pessoa de contato no canal', example: 'joana@silva.com.br', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    contato?: string | null;
}

export class IPessoaJuridicaParcial extends PartialType(IPessoaJuridica) { }

const PESSOA_COMPLETA = { include: { rg: true, estadocivil: true, meioContato: true } } as const;

export const INCLUDE_PJ = {
    representante: PESSOA_COMPLETA,
    meioContato: true,
    clientes: { select: { clienteId: true } },
} satisfies Prisma.PessoaJuridicaInclude;

@Injectable()
export class PessoaJuridicaService {
    constructor(private readonly prisma: PrismaService) { }

    async pessoaJuridicaBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        try {
            const [total, pessoasJuridicas] = await Promise.all([
                this.prisma.pessoaJuridica.count(),
                this.prisma.pessoaJuridica.findMany({
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { razaoSocial: 'asc' },
                    include: INCLUDE_PJ,
                }),
            ]);
            return { total, pagina, tamanho, pessoasJuridicas };
        } catch (erro) {
            throw erro;
        }
    }

    async pessoaJuridicaBuscarPorId(id: number) {
        try {
            const pj = await this.prisma.pessoaJuridica.findUnique({ where: { id }, include: { ...INCLUDE_PJ, documentos: true } });
            if (!pj) {
                throw new NotFoundException(`Pessoa Jurídica com ID ${id} não encontrada.`);
            }
            return pj;
        } catch (erro) {
            throw erro;
        }
    }

    /** Usada no cadastro do cliente para vincular uma empresa que já existe */
    async pessoaJuridicaBuscarPorCNPJ(cnpj: string) {
        try {
            const pj = await this.prisma.pessoaJuridica.findUnique({ where: { cnpj }, include: { ...INCLUDE_PJ, documentos: true } });
            if (!pj) {
                throw new NotFoundException(`Pessoa Jurídica com CNPJ ${cnpj} não encontrada.`);
            }
            return pj;
        } catch (erro) {
            throw erro;
        }
    }

    async pessoaJuridicaCadastrar(data: IPessoaJuridica) {
        try {
            return await this.prisma.$transaction(async (tx) => {
                const id = await salvarPessoaJuridica(tx, data);
                return tx.pessoaJuridica.findUniqueOrThrow({ where: { id }, include: INCLUDE_PJ });
            });
        } catch (erro) {
            throw erro;
        }
    }

    async pessoaJuridicaAtualizar(id: number, data: IPessoaJuridicaParcial) {
        try {
            const atual = await this.pessoaJuridicaBuscarPorId(id);
            return await this.prisma.$transaction(async (tx) => {
                const completo = Object.assign({}, data, { cnpj: data.cnpj ?? atual.cnpj, razaoSocial: data.razaoSocial ?? atual.razaoSocial });
                await salvarPessoaJuridica(tx, completo, id);
                return tx.pessoaJuridica.findUniqueOrThrow({ where: { id }, include: INCLUDE_PJ });
            });
        } catch (erro) {
            throw erro;
        }
    }

    async pessoaJuridicaDeletar(id: number) {
        try {
            await this.pessoaJuridicaBuscarPorId(id);
            await this.prisma.pessoaJuridica.delete({ where: { id } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }
}

/**
 * Grava a empresa dentro da transação de quem chama e devolve o id. Com `id`, atualiza; sem `id`, cria.
 * O representante pode vir como pessoa nova (`representante`), como id (`representanteId`) ou faltar:
 * ele só é exigido ao emitir contrato em nome da empresa (ADR 010).
 */
export async function salvarPessoaJuridica(tx: Prisma.TransactionClient, data: IPessoaJuridica, id?: number): Promise<number> {
    if (id && !(await tx.pessoaJuridica.findUnique({ where: { id }, select: { id: true } }))) {
        throw new NotFoundException(`Pessoa Jurídica com ID ${id} não encontrada.`);
    }
    const mesmoCnpj = await tx.pessoaJuridica.findUnique({ where: { cnpj: data.cnpj }, select: { id: true } });
    if (mesmoCnpj && mesmoCnpj.id !== id) {
        throw new ConflictException(`Já existe uma empresa com o CNPJ ${data.cnpj}. Busque pelo CNPJ para vinculá-la ao cliente.`);
    }

    await validarMeioContato(tx, data.meioContatoId);

    let representanteId = data.representanteId;
    if (data.representante) {
        representanteId = await salvarPessoaFisica(tx, data.representante);
    } else if (representanteId) {
        const pf = await tx.pessoaFisica.findUnique({ where: { id: representanteId }, select: { id: true } });
        if (!pf) {
            throw new NotFoundException(`Representante (pessoa física) com ID ${representanteId} não encontrado.`);
        }
    }

    const campos = {
        cnpj: data.cnpj,
        razaoSocial: data.razaoSocial,
        ...(representanteId !== undefined && { representanteId }),
        ...(data.copiaCnpj !== undefined && { copiaCnpj: data.copiaCnpj }),
        ...(data.contratoSocial !== undefined && { contratoSocial: data.contratoSocial }),
        ...(data.copiaContratoSocial !== undefined && { copiaContratoSocial: data.copiaContratoSocial }),
        ...(data.nomeFantasia !== undefined && { nomeFantasia: data.nomeFantasia }),
        ...(data.ramoAtividade !== undefined && { ramoAtividade: data.ramoAtividade }),
        ...(data.representanteCargo !== undefined && { representanteCargo: data.representanteCargo }),
        ...(data.contatoNome !== undefined && { contatoNome: data.contatoNome }),
        ...(data.meioContatoId !== undefined && { meioContatoId: data.meioContatoId }),
        ...(data.contato !== undefined && { contato: data.contato }),
    };

    if (id) {
        await tx.pessoaJuridica.update({ where: { id }, data: campos, select: { id: true } });
        return id;
    }
    const criada = await tx.pessoaJuridica.create({ data: campos, select: { id: true } });
    return criada.id;
}
