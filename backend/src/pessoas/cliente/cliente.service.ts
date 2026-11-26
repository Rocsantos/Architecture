import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IMOVEL_RESUMO } from '../../projeto/imovel/imovel.service.js';
import { IPessoaFisica, salvarPessoaFisica } from '../pessoaFisica/pessoaFisica.service.js';
import { IPessoaJuridica, salvarPessoaJuridica } from '../pessoaJuridica/pessoaJuridica.service.js';

/** Empresa do cliente no cadastro: nova (sem `id`) ou já cadastrada (com `id`, atualiza e vincula) */
export class IClientePessoaJuridica extends IPessoaJuridica {
    @ApiPropertyOptional({ description: 'ID da empresa já cadastrada: atualiza os dados e vincula ao cliente', example: 3 })
    @IsOptional()
    @IsInt()
    id?: number;

    @ApiPropertyOptional({
        description: 'A pessoa física do cliente é o representante legal da empresa. Tem prioridade sobre `representante` e `representanteId`',
        example: true,
    })
    @IsOptional()
    @IsBoolean()
    representanteEhCliente?: boolean;
}

export class ICliente {
    @ApiPropertyOptional({ description: 'Pessoa física do cliente. Opcional se o cliente tiver ao menos uma empresa', type: () => IPessoaFisica })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaFisica)
    pf?: IPessoaFisica;

    @ApiPropertyOptional({
        description: 'Empresas do cliente. Na edição, a lista substitui os vínculos atuais. Obrigatória se o cliente não tiver pessoa física',
        type: () => [IClientePessoaJuridica],
    })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IClientePessoaJuridica)
    pessoasJuridicas?: IClientePessoaJuridica[];

    @ApiPropertyOptional({ description: 'E-mail do cliente. Informe o e-mail ou o celular', example: 'cliente@email.com', nullable: true })
    @IsOptional()
    @IsEmail()
    @MaxLength(191)
    email?: string | null;

    @ApiPropertyOptional({ description: 'Celular (apenas dígitos). Informe o e-mail ou o celular', example: '11987654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(16)
    celular?: string | null;

    @ApiPropertyOptional({ description: 'Telefone fixo (apenas dígitos)', example: '1132654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(16)
    telefone?: string | null;

    @ApiPropertyOptional({ description: 'Indica se o cliente está ativo', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'Lead que vira este cliente. Só no cadastro', example: 4 })
    @IsOptional()
    @IsInt()
    leadId?: number;
}

export class IClienteParcial extends PartialType(ICliente) { }

const PESSOA_COMPLETA = { include: { rg: true, estadocivil: true, meioContato: true } } as const;

export const INCLUDE_CLIENTE = {
    pf: PESSOA_COMPLETA,
    pessoasJuridicas: {
        orderBy: { pjId: 'asc' },
        include: { pj: { include: { representante: PESSOA_COMPLETA, meioContato: true } } },
    },
    // Só os imóveis ativos, pelo vínculo N:N (ADR 011)
    imoveis: { where: { imovel: { ativo: true } }, orderBy: { imovelId: 'asc' }, include: { imovel: IMOVEL_RESUMO } },
} satisfies Prisma.ClienteInclude;

/** Resumo do cliente nas telas de OS, contrato e projeto. O nome é o da PF ou, sem ela, o da primeira empresa. */
export const CLIENTE_RESUMO = {
    select: {
        id: true,
        email: true,
        pf: { select: { id: true, nome: true, cpf: true } },
        pessoasJuridicas: { orderBy: { pjId: 'asc' }, select: { pj: { select: { id: true, razaoSocial: true, cnpj: true } } } },
    },
} satisfies Prisma.ClienteDefaultArgs;

const vazio = (valor?: string | null) => !valor?.trim();

/** Regra do cliente: e-mail ou celular (ADR 010) */
function validarContato(email?: string | null, celular?: string | null) {
    if (vazio(email) && vazio(celular)) {
        throw new BadRequestException('Informe o e-mail ou o celular do cliente.');
    }
}

@Injectable()
export class ClienteService {
    constructor(private readonly prisma: PrismaService) { }

    async clienteBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        try {
            const where: Prisma.ClienteWhereInput = { ativo: true };
            const [total, clientes] = await Promise.all([
                this.prisma.cliente.count({ where }),
                this.prisma.cliente.findMany({ where, skip: (pagina - 1) * tamanho, take: tamanho, include: INCLUDE_CLIENTE }),
            ]);
            return { total, pagina, tamanho, clientes };
        } catch (erro) {
            throw erro;
        }
    }

    async clienteBuscarPorId(id: number) {
        try {
            const cliente = await this.prisma.cliente.findUnique({ where: { id }, include: { ...INCLUDE_CLIENTE, documentos: true } });
            if (!cliente) {
                throw new NotFoundException(`Cliente com ID ${id} não encontrado.`);
            }
            return cliente;
        } catch (erro) {
            throw erro;
        }
    }

    async clienteBuscarPorCPF(cpf: string) {
        try {
            const cliente = await this.prisma.cliente.findFirst({
                where: { pf: { cpf }, ativo: true },
                include: { ...INCLUDE_CLIENTE, documentos: true },
            });
            if (!cliente) {
                throw new NotFoundException(`Cliente com CPF ${cpf} não encontrado.`);
            }
            return cliente;
        } catch (erro) {
            throw erro;
        }
    }

    /** Cliente pessoa física ou só pessoa jurídica. Com `leadId`, o lead passa a apontar para o cliente criado. */
    async clienteCadastrar(data: ICliente) {
        try {
            validarContato(data.email, data.celular);
            if (!data.pf && !data.pessoasJuridicas?.length) {
                throw new BadRequestException('Informe a pessoa física ou ao menos uma empresa do cliente.');
            }
            await this.validarEmailLivre(data.email);
            if (data.leadId) await this.validarLead(data.leadId);

            return await this.prisma.$transaction(async (tx) => {
                const pfId = data.pf ? await this.gravarPessoaFisica(tx, data.pf) : null;
                const pjIds = await this.gravarEmpresas(tx, data.pessoasJuridicas ?? [], pfId);
                const { id } = await tx.cliente.create({
                    data: {
                        email: data.email || null,
                        celular: data.celular || null,
                        telefone: data.telefone || null,
                        pfId,
                        ativo: data.ativo ?? true,
                        pessoasJuridicas: { create: pjIds.map(pjId => ({ pjId })) },
                    },
                    select: { id: true },
                });
                if (data.leadId) {
                    await tx.lead.update({ where: { id: data.leadId }, data: { clienteId: id } });
                    // Os briefings do lead passam ao cliente (ADR 016)
                    await tx.briefing.updateMany({ where: { leadId: data.leadId, clienteId: null }, data: { clienteId: id } });
                }
                return tx.cliente.findUniqueOrThrow({ where: { id }, include: INCLUDE_CLIENTE });
            });
        } catch (erro) {
            throw traduzirUnico(erro);
        }
    }

    /** Atualiza o cliente, a pessoa física e as empresas numa transação. `pessoasJuridicas` substitui os vínculos. */
    async clienteAtualizar(id: number, data: IClienteParcial) {
        try {
            const atual = await this.clienteBuscarPorId(id);
            validarContato(
                data.email !== undefined ? data.email : atual.email,
                data.celular !== undefined ? data.celular : atual.celular,
            );
            if (data.email) await this.validarEmailLivre(data.email, id);

            return await this.prisma.$transaction(async (tx) => {
                const pfId = data.pf ? await this.gravarPessoaFisica(tx, data.pf, id, atual.pfId) : atual.pfId;

                if (data.pessoasJuridicas !== undefined) {
                    const pjIds = await this.gravarEmpresas(tx, data.pessoasJuridicas, pfId);
                    if (!pfId && pjIds.length === 0) {
                        throw new BadRequestException('Cliente sem pessoa física precisa de ao menos uma empresa.');
                    }
                    await tx.clientePessoaJuridica.deleteMany({ where: { clienteId: id, pjId: { notIn: pjIds } } });
                    await tx.clientePessoaJuridica.createMany({ data: pjIds.map(pjId => ({ clienteId: id, pjId })), skipDuplicates: true });
                }

                return tx.cliente.update({
                    where: { id },
                    data: {
                        ...(data.email !== undefined && { email: data.email || null }),
                        ...(data.celular !== undefined && { celular: data.celular || null }),
                        ...(data.telefone !== undefined && { telefone: data.telefone || null }),
                        ...(data.ativo !== undefined && { ativo: data.ativo }),
                        ...(pfId !== atual.pfId && { pfId }),
                    },
                    include: INCLUDE_CLIENTE,
                });
            });
        } catch (erro) {
            throw traduzirUnico(erro);
        }
    }

    async clienteDeletar(id: number) {
        try {
            await this.clienteBuscarPorId(id);
            await this.prisma.cliente.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarEmailLivre(email?: string | null, clienteId?: number) {
        if (!email) return;
        const existente = await this.prisma.cliente.findUnique({ where: { email }, select: { id: true } });
        if (existente && existente.id !== clienteId) {
            throw new ConflictException('Já existe um cliente com este e-mail.');
        }
    }

    private async validarLead(leadId: number) {
        const lead = await this.prisma.lead.findFirst({ where: { id: leadId, ativo: true }, select: { clienteId: true } });
        if (!lead) {
            throw new NotFoundException(`Lead com ID ${leadId} não encontrado.`);
        }
        if (lead.clienteId) {
            throw new ConflictException(`O lead já virou o cliente #${lead.clienteId}.`);
        }
    }

    /** A PF de um cliente não pode ser a PF de outro cliente. Na edição, atualiza a PF atual do cliente. */
    private async gravarPessoaFisica(tx: Prisma.TransactionClient, pf: IPessoaFisica, clienteId?: number, pfAtualId?: number | null) {
        const outra = await tx.pessoaFisica.findUnique({ where: { cpf: pf.cpf }, select: { cliente: { select: { id: true } } } });
        if (outra?.cliente && outra.cliente.id !== clienteId) {
            throw new ConflictException(`O CPF ${pf.cpf} já pertence ao cliente #${outra.cliente.id}.`);
        }
        return salvarPessoaFisica(tx, pf, pfAtualId);
    }

    /** Grava cada empresa e devolve os ids, sem repetição. `representanteEhCliente` aponta o representante para a PF do cliente. */
    private async gravarEmpresas(tx: Prisma.TransactionClient, empresas: IClientePessoaJuridica[], pfId: number | null) {
        const ids: number[] = [];
        for (const { id, representanteEhCliente, ...empresa } of empresas) {
            if (representanteEhCliente) {
                if (!pfId) {
                    throw new BadRequestException('O cliente não tem pessoa física para ser o representante da empresa.');
                }
                empresa.representanteId = pfId;
                delete empresa.representante;
            }
            ids.push(await salvarPessoaJuridica(tx, empresa, id));
        }
        return [...new Set(ids)];
    }
}

/** RG repetido ou corrida entre dois cadastros: o índice único recusa */
function traduzirUnico(erro: unknown) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        const alvo = (erro.meta?.target as string | string[] | undefined)?.toString() ?? 'campo único';
        return new ConflictException(`Já existe um cadastro com o mesmo valor em ${alvo}.`);
    }
    return erro;
}
