import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PessoaFisicaService, IPessoaFisica } from '../pessoaFisica/pessoaFisica.service.js';
import { PessoaJuridicaService, IPessoaJuridica } from '../pessoaJuridica/pessoaJuridica.service.js';

export class ICliente {
    @ApiPropertyOptional({ description: 'ID da Pessoa Física associada', example: 1 })
    @IsOptional()
    @IsInt()
    pfId?: number;

    @ApiPropertyOptional({ description: 'Dados de Pessoa Física para criação direta', type: () => IPessoaFisica })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaFisica)
    pf?: IPessoaFisica;

    @ApiPropertyOptional({ description: 'ID da Pessoa Jurídica associada. `null` desvincula a PJ.', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    pjId?: number | null;

    @ApiPropertyOptional({ description: 'Dados de Pessoa Jurídica para criação direta', type: () => IPessoaJuridica })
    @IsOptional()
    @ValidateNested()
    @Type(() => IPessoaJuridica)
    pj?: IPessoaJuridica;

    @ApiProperty({ description: 'E-mail do cliente', example: 'cliente@email.com' })
    @IsEmail()
    @MaxLength(255)
    email!: string;

    @ApiPropertyOptional({ description: 'Número do celular (apenas dígitos)', example: '11987654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(16)
    celular?: string | null;

    @ApiPropertyOptional({ description: 'Número de telefone fixo (apenas dígitos)', example: '1132654321', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(16)
    telefone?: string | null;

    @ApiPropertyOptional({ description: 'Indica se o cliente está ativo', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;
}

export class IClienteParcial extends PartialType(ICliente) { }

@Injectable()
export class ClienteService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly pessoaFisicaService: PessoaFisicaService,
        private readonly pessoaJuridicaService: PessoaJuridicaService,
    ) { }

    async clienteBuscarTodos(pagina: number = 1, tamanho: number = 10) {
        const skip = (pagina - 1) * tamanho;
        const [total, clientes] = await Promise.all([
            this.prisma.cliente.count({ where: { ativo: true } }),
            this.prisma.cliente.findMany({
                where: { ativo: true },
                skip,
                take: tamanho,
                include: {
                    pf: { include: { rg: true, estadocivil: true } },
                    pj: true,
                    imoveis: { include: { endereco: true } },
                },
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            clientes,
        };
    }

    async clienteBuscarPorId(id: number) {
        const cliente = await this.prisma.cliente.findUnique({
            where: { id },
            include: {
                pf: { include: { rg: true, estadocivil: true } },
                pj: true,
                imoveis: { include: { endereco: true } },
                documentos: true,
            },
        });

        if (!cliente) {
            throw new NotFoundException(`Cliente com ID ${id} não encontrado.`);
        }

        return cliente;
    }

    async clienteBuscarPorCPF(cpf: string) {
        const cliente = await this.prisma.cliente.findFirst({
            where: {
                pf: { cpf },
                ativo: true,
            },
            include: {
                pf: { include: { rg: true, estadocivil: true } },
                pj: true,
                imoveis: { include: { endereco: true } },
                documentos: true,
            },
        });

        if (!cliente) {
            throw new NotFoundException(`Cliente com CPF ${cpf} não encontrado.`);
        }

        return cliente;
    }

    async clienteCadastrar(data: ICliente) {
        const existingEmail = await this.prisma.cliente.findUnique({
            where: { email: data.email },
        });

        if (existingEmail) {
            throw new ConflictException('Já existe um cliente com este e-mail.');
        }

        let pfId = data.pfId;
        if (!pfId && data.pf) {
            const pfCriada = await this.pessoaFisicaService.pessoaFisicaCadastrar(data.pf);
            pfId = pfCriada.id;
        }

        if (!pfId) {
            throw new ConflictException('Pessoa Física é obrigatória para cadastrar um Cliente.');
        }

        const existingClientePF = await this.prisma.cliente.findUnique({
            where: { pfId },
        });

        if (existingClientePF) {
            throw new ConflictException('Esta Pessoa Física já está vinculada a um Cliente.');
        }

        let pjId = data.pjId;
        if (!pjId && data.pj) {
            if (!data.pj.representanteId) {
                data.pj.representanteId = pfId;
            }
            const pjCriada = await this.pessoaJuridicaService.pessoaJuridicaCadastrar(data.pj);
            pjId = pjCriada.id;
        }

        return this.prisma.cliente.create({
            data: {
                email: data.email,
                celular: data.celular,
                telefone: data.telefone,
                pfId,
                pjId: pjId ?? null,
                ativo: data.ativo ?? true,
            },
            include: {
                pf: { include: { rg: true, estadocivil: true } },
                pj: true,
            },
        });
    }

    async clienteAtualiza(id: number, data: IClienteParcial) {
        await this.clienteBuscarPorId(id);

        if (data.email) {
            const existingEmail = await this.prisma.cliente.findUnique({
                where: { email: data.email },
            });
            if (existingEmail && existingEmail.id !== id) {
                throw new ConflictException('E-mail já está em uso por outro cliente.');
            }
        }

        return this.prisma.cliente.update({
            where: { id },
            data: {
                ...(data.email && { email: data.email }),
                ...(data.celular !== undefined && { celular: data.celular }),
                ...(data.telefone !== undefined && { telefone: data.telefone }),
                ...(data.ativo !== undefined && { ativo: data.ativo }),
                ...(data.pfId !== undefined && { pfId: data.pfId }),
                ...(data.pjId !== undefined && { pjId: data.pjId }),
            },
            include: {
                pf: { include: { rg: true, estadocivil: true } },
                pj: true,
            },
        });
    }

    async clienteDeletar(id: number) {
        await this.clienteBuscarPorId(id);

        await this.prisma.cliente.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Cliente desativado com sucesso.' };
    }
}
