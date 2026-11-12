import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsDateString, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hojeNoEscritorio } from '../../utils/datas.js';

export class ILead {
    @ApiProperty({ description: 'Primeiro nome', example: 'Carla' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    nome!: string;

    @ApiPropertyOptional({ description: 'E-mail. Informe o e-mail ou o celular', example: 'carla@email.com', nullable: true })
    @IsOptional()
    @IsEmail()
    @MaxLength(255)
    email?: string | null;

    @ApiPropertyOptional({ description: 'Celular, apenas dígitos. Informe o e-mail ou o celular', example: '11987654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(16)
    celular?: string | null;

    @ApiProperty({ description: 'Canal por onde o lead chegou. Lista em GET /lead/meios-contato', example: 1 })
    @IsInt()
    meioContatoId!: number;

    @ApiPropertyOptional({ description: 'Último dia em que o escritório falou com o lead. Padrão: hoje', example: '2026-11-12' })
    @IsOptional()
    @IsDateString()
    ultimoContatoEm?: string;
}

export class ILeadParcial extends PartialType(ILead) { }

export interface ILeadFiltro {
    /** Procura no nome, no e-mail e no celular */
    busca?: string;
    meioContatoId?: number;
    /** Criados a partir deste dia (AAAA-MM-DD) */
    criadoDe?: string;
    /** Criados até este dia (AAAA-MM-DD) */
    criadoAte?: string;
    /** Último contato neste dia ou antes: leads há mais tempo sem contato (AAAA-MM-DD) */
    ultimoContatoAte?: string;
}

const INCLUDE_LEAD = { meioContato: true } satisfies Prisma.LeadInclude;

const vazio = (valor?: string | null) => !valor?.trim();

/** Coluna `@db.Date`: meia-noite UTC do dia (como `hojeNoEscritorio`) */
const diaDaColuna = (data: string) => new Date(`${data.slice(0, 10)}T00:00:00.000Z`);

/** Começo do dia em Brasília, para comparar com `criadoEm` (data e hora em UTC) */
const inicioDoDia = (data: string) => new Date(`${data}T00:00:00.000-03:00`);

function validarContato(email?: string | null, celular?: string | null) {
    if (vazio(email) && vazio(celular)) {
        throw new BadRequestException('Informe o e-mail ou o celular do lead.');
    }
}

@Injectable()
export class LeadService {
    constructor(private readonly prisma: PrismaService) { }

    /** Leads ativos que ainda não viraram cliente, do mais tempo sem contato para o mais recente */
    async leadBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: ILeadFiltro = {}) {
        try {
            const busca = filtros.busca?.trim();
            const digitos = busca?.replace(/\D/g, '');
            // Até o fim do dia: menor que o começo do dia seguinte
            const fimCriacao = filtros.criadoAte ? inicioDoDia(filtros.criadoAte) : undefined;
            fimCriacao?.setUTCDate(fimCriacao.getUTCDate() + 1);

            const where: Prisma.LeadWhereInput = {
                ativo: true,
                clienteId: null,
                ...(busca && {
                    OR: [
                        { nome: { contains: busca } },
                        { email: { contains: busca } },
                        ...(digitos ? [{ celular: { contains: digitos } }] : []),
                    ],
                }),
                ...(filtros.meioContatoId && { meioContatoId: filtros.meioContatoId }),
                ...((filtros.criadoDe || fimCriacao) && {
                    criadoEm: {
                        ...(filtros.criadoDe && { gte: inicioDoDia(filtros.criadoDe) }),
                        ...(fimCriacao && { lt: fimCriacao }),
                    },
                }),
                ...(filtros.ultimoContatoAte && { ultimoContatoEm: { lte: diaDaColuna(filtros.ultimoContatoAte) } }),
            };
            const [total, leads] = await Promise.all([
                this.prisma.lead.count({ where }),
                this.prisma.lead.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ ultimoContatoEm: 'asc' }, { id: 'asc' }],
                    include: INCLUDE_LEAD,
                }),
            ]);
            return { total, pagina, tamanho, leads };
        } catch (erro) {
            throw erro;
        }
    }

    async leadBuscarPorId(id: number) {
        try {
            const lead = await this.prisma.lead.findFirst({ where: { id, ativo: true }, include: INCLUDE_LEAD });
            if (!lead) {
                throw new NotFoundException(`Lead com ID ${id} não encontrado.`);
            }
            return lead;
        } catch (erro) {
            throw erro;
        }
    }

    /** Lista auxiliar do formulário: canais da tabela de apoio, populada no seed */
    async leadBuscarMeiosContato() {
        try {
            return await this.prisma.meioContato.findMany({ orderBy: { nome: 'asc' } });
        } catch (erro) {
            throw erro;
        }
    }

    async leadCadastrar(data: ILead) {
        try {
            validarContato(data.email, data.celular);
            await this.validarMeioContato(data.meioContatoId);
            return await this.prisma.lead.create({
                data: {
                    nome: data.nome.trim(),
                    email: data.email || null,
                    celular: data.celular || null,
                    meioContatoId: data.meioContatoId,
                    ultimoContatoEm: data.ultimoContatoEm ? diaDaColuna(data.ultimoContatoEm) : hojeNoEscritorio(),
                },
                include: INCLUDE_LEAD,
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Lead convertido não muda: os dados passam a ser do cliente */
    async leadAtualizar(id: number, data: ILeadParcial) {
        try {
            const atual = await this.leadBuscarPorId(id);
            if (atual.clienteId) {
                throw new ConflictException(`O lead já virou o cliente #${atual.clienteId}.`);
            }
            validarContato(
                data.email !== undefined ? data.email : atual.email,
                data.celular !== undefined ? data.celular : atual.celular,
            );
            if (data.meioContatoId !== undefined) await this.validarMeioContato(data.meioContatoId);

            return await this.prisma.lead.update({
                where: { id },
                data: {
                    ...(data.nome !== undefined && { nome: data.nome.trim() }),
                    ...(data.email !== undefined && { email: data.email || null }),
                    ...(data.celular !== undefined && { celular: data.celular || null }),
                    ...(data.meioContatoId !== undefined && { meioContatoId: data.meioContatoId }),
                    ...(data.ultimoContatoEm !== undefined && { ultimoContatoEm: diaDaColuna(data.ultimoContatoEm) }),
                },
                include: INCLUDE_LEAD,
            });
        } catch (erro) {
            throw erro;
        }
    }

    async leadDeletar(id: number) {
        try {
            await this.leadBuscarPorId(id);
            await this.prisma.lead.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarMeioContato(meioContatoId: number) {
        const meio = await this.prisma.meioContato.findUnique({ where: { id: meioContatoId }, select: { id: true } });
        if (!meio) {
            throw new NotFoundException(`Meio de contato com ID ${meioContatoId} não encontrado.`);
        }
    }
}
