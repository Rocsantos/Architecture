import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

export class IServicoOS {
    @ApiPropertyOptional({ description: 'ID do serviço já vinculado (informar na edição para manter o item)', example: 1 })
    @IsOptional()
    @IsInt()
    id?: number;

    @ApiProperty({ description: 'ID do Tipo de Serviço', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiPropertyOptional({ description: 'Observações sobre o serviço', example: 'Incluir planta de cobertura', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    observacao?: string | null;
}

export class IOrdemDeServico {
    @ApiProperty({ description: 'ID do cliente da OS', example: 1 })
    @IsInt()
    clienteId!: number;

    @ApiPropertyOptional({ description: 'ID do imóvel (ImovelCliente) do cliente onde o serviço será executado', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    imovelId?: number | null;

    @ApiProperty({ description: 'ID UUID do usuário responsável', example: '3f2b8c1e-7a4d-4e9b-9c2a-1d5e6f7a8b9c' })
    @IsUUID()
    responsavelId!: string;

    @ApiProperty({ description: 'ID UUID do usuário revisor', example: '3f2b8c1e-7a4d-4e9b-9c2a-1d5e6f7a8b9c' })
    @IsUUID()
    revisorId!: string;

    @ApiPropertyOptional({ description: 'ID da situação atual da OS', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    situacaoId?: number | null;

    @ApiProperty({ description: 'Título da ordem de serviço', example: 'Projeto residencial - Casa Silva' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Descrição detalhada da ordem de serviço', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Indica se a OS está ativa', default: true })
    @IsOptional()
    @IsBoolean()
    ativo?: boolean;

    @ApiPropertyOptional({ description: 'Data de recebimento (ISO 8601)', example: '2026-11-04', nullable: true })
    @IsOptional()
    @IsDateString()
    dataRecebido?: string | null;

    @ApiPropertyOptional({ description: 'Data de finalização (ISO 8601)', example: '2026-12-20', nullable: true })
    @IsOptional()
    @IsDateString()
    dataFinalizacao?: string | null;

    @ApiProperty({ description: 'Data limite / prazo de entrega da OS (ISO 8601)', example: '2026-12-15' })
    @IsDateString()
    dataPrazo!: string;

    @ApiPropertyOptional({
        description: 'Serviços da OS. Na edição, a lista enviada substitui a atual: itens sem `id` são criados e itens ausentes são desativados.',
        type: () => [IServicoOS],
    })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IServicoOS)
    servicos?: IServicoOS[];
}

export class IOrdemDeServicoParcial extends PartialType(IOrdemDeServico) { }

export interface IOrdemDeServicoFiltros {
    clienteId?: number;
    situacaoId?: number;
}

const USUARIO_RESUMO = { select: { id: true, username: true, email: true } } as const;

const INCLUDE_OS = {
    cliente: {
        select: {
            id: true,
            email: true,
            pf: { select: { id: true, nome: true, cpf: true } },
            pj: { select: { id: true, razaoSocial: true, cnpj: true } },
        },
    },
    imovel: { include: { endereco: true } },
    responsavel: USUARIO_RESUMO,
    revisor: USUARIO_RESUMO,
    situacao: true,
    servicos: { where: { ativo: true }, include: { tipoServico: true } },
    linhaDoTempo: { include: { etapa: true } },
} satisfies Prisma.OrdemDeServicoInclude;

const CAMPOS_OBRIGATORIOS: (keyof IOrdemDeServico)[] = ['clienteId', 'responsavelId', 'revisorId', 'titulo', 'dataPrazo'];

@Injectable()
export class OrdemDeServicoService {
    constructor(private readonly prisma: PrismaService) { }

    async ordemDeServicoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IOrdemDeServicoFiltros = {}) {
        const skip = (pagina - 1) * tamanho;
        const where: Prisma.OrdemDeServicoWhereInput = {
            ativo: true,
            ...(filtros.clienteId && { clienteId: filtros.clienteId }),
            ...(filtros.situacaoId && { situacaoId: filtros.situacaoId }),
        };

        const [total, ordensDeServico] = await Promise.all([
            this.prisma.ordemDeServico.count({ where }),
            this.prisma.ordemDeServico.findMany({
                where,
                skip,
                take: tamanho,
                orderBy: { dataPrazo: 'asc' },
                include: INCLUDE_OS,
            }),
        ]);

        return {
            total,
            pagina,
            tamanho,
            ordensDeServico,
        };
    }

    async ordemDeServicoBuscarPorId(id: number, client: Prisma.TransactionClient = this.prisma) {
        const os = await client.ordemDeServico.findUnique({
            where: { id },
            include: {
                ...INCLUDE_OS,
                documentos: { include: { documento: true } },
            },
        });

        if (!os) {
            throw new NotFoundException(`Ordem de Serviço com ID ${id} não encontrada.`);
        }

        return os;
    }

    async ordemDeServicoCadastrar(data: IOrdemDeServico) {
        const ausentes = CAMPOS_OBRIGATORIOS.filter(campo => !data[campo]);
        if (ausentes.length) {
            throw new BadRequestException(`Campos obrigatórios não informados: ${ausentes.join(', ')}.`);
        }

        return this.prisma.$transaction(async (tx) => {
            await this.validarVinculos(tx, data, data.clienteId);
            const servicos = data.servicos ?? [];
            this.validarServicosDuplicados(servicos);
            await this.validarTiposServico(tx, servicos);

            const os = await tx.ordemDeServico.create({
                data: {
                    clienteId: data.clienteId,
                    imovelId: data.imovelId ?? null,
                    responsavelId: data.responsavelId,
                    revisorId: data.revisorId,
                    situacaoId: data.situacaoId,
                    titulo: data.titulo,
                    descricao: data.descricao,
                    ativo: data.ativo ?? true,
                    dataPrazo: new Date(data.dataPrazo),
                    dataRecebido: data.dataRecebido ? new Date(data.dataRecebido) : null,
                    dataFinalizacao: data.dataFinalizacao ? new Date(data.dataFinalizacao) : null,
                    servicos: {
                        create: servicos.map(s => ({
                            tipoServicoId: s.tipoServicoId,
                            observacao: s.observacao,
                        })),
                    },
                },
            });

            return this.ordemDeServicoBuscarPorId(os.id, tx);
        });
    }

    async ordemDeServicoAtualiza(id: number, data: IOrdemDeServicoParcial) {
        return this.prisma.$transaction(async (tx) => {
            const atual = await this.ordemDeServicoBuscarPorId(id, tx);
            const clienteId = data.clienteId ?? atual.clienteId;

            // Trocar o cliente sem informar o imóvel desvincula o imóvel do cliente anterior
            const imovelId = data.imovelId !== undefined
                ? data.imovelId
                : clienteId !== atual.clienteId ? null : undefined;

            await this.validarVinculos(tx, { ...data, imovelId }, clienteId);

            if (data.servicos !== undefined) {
                await this.sincronizarServicos(tx, id, data.servicos);
            }

            await tx.ordemDeServico.update({
                where: { id },
                data: {
                    ...(data.clienteId && { clienteId: data.clienteId }),
                    ...(imovelId !== undefined && { imovelId }),
                    ...(data.responsavelId && { responsavelId: data.responsavelId }),
                    ...(data.revisorId && { revisorId: data.revisorId }),
                    ...(data.situacaoId !== undefined && { situacaoId: data.situacaoId }),
                    ...(data.titulo && { titulo: data.titulo }),
                    ...(data.descricao !== undefined && { descricao: data.descricao }),
                    ...(data.ativo !== undefined && { ativo: data.ativo }),
                    ...(data.dataPrazo && { dataPrazo: new Date(data.dataPrazo) }),
                    ...(data.dataRecebido !== undefined && {
                        dataRecebido: data.dataRecebido ? new Date(data.dataRecebido) : null,
                    }),
                    ...(data.dataFinalizacao !== undefined && {
                        dataFinalizacao: data.dataFinalizacao ? new Date(data.dataFinalizacao) : null,
                    }),
                },
            });

            return this.ordemDeServicoBuscarPorId(id, tx);
        });
    }

    async ordemDeServicoDeletar(id: number) {
        await this.ordemDeServicoBuscarPorId(id);

        await this.prisma.ordemDeServico.update({
            where: { id },
            data: { ativo: false },
        });

        return { message: 'Ordem de Serviço desativada com sucesso.' };
    }

    /**
     * Valida cliente, imóvel (deve pertencer ao cliente), responsável, revisor e situação.
     * Só verifica os campos informados, permitindo uso em atualizações parciais.
     */
    private async validarVinculos(tx: Prisma.TransactionClient, data: Partial<IOrdemDeServico>, clienteId: number) {
        if (data.clienteId) {
            const cliente = await tx.cliente.findUnique({ where: { id: data.clienteId } });
            if (!cliente || !cliente.ativo) {
                throw new NotFoundException(`Cliente com ID ${data.clienteId} não encontrado ou inativo.`);
            }
        }

        if (data.imovelId) {
            const imovel = await tx.imovelCliente.findUnique({ where: { id: data.imovelId } });
            if (!imovel || !imovel.ativo) {
                throw new NotFoundException(`Imóvel com ID ${data.imovelId} não encontrado ou inativo.`);
            }
            if (imovel.clienteId !== clienteId) {
                throw new ConflictException('O imóvel informado não pertence ao cliente da Ordem de Serviço.');
            }
        }

        for (const [campo, usuarioId] of [['responsável', data.responsavelId], ['revisor', data.revisorId]] as const) {
            if (!usuarioId) continue;
            const usuario = await tx.usuario.findUnique({ where: { id: usuarioId }, select: { id: true } });
            if (!usuario) {
                throw new NotFoundException(`Usuário ${campo} com ID ${usuarioId} não encontrado.`);
            }
        }

        if (data.situacaoId) {
            const situacao = await tx.situacao.findUnique({ where: { id: data.situacaoId } });
            if (!situacao || !situacao.ativo) {
                throw new NotFoundException(`Situação com ID ${data.situacaoId} não encontrada ou inativa.`);
            }
        }
    }

    private validarServicosDuplicados(servicos: IServicoOS[]) {
        const tipos = servicos.map(s => s.tipoServicoId);
        const repetidos = tipos.filter((tipo, i) => tipos.indexOf(tipo) !== i);
        if (repetidos.length) {
            throw new ConflictException(`Tipo de serviço repetido na Ordem de Serviço: ${[...new Set(repetidos)].join(', ')}.`);
        }
    }

    private async validarTiposServico(tx: Prisma.TransactionClient, servicos: IServicoOS[]) {
        const ids = [...new Set(servicos.map(s => s.tipoServicoId))];
        if (!ids.length) return;

        const encontrados = await tx.tipoServico.findMany({
            where: { id: { in: ids }, ativo: true },
            select: { id: true },
        });
        const encontradosIds = new Set(encontrados.map(t => t.id));
        const ausentes = ids.filter(tipoId => !encontradosIds.has(tipoId));
        if (ausentes.length) {
            throw new NotFoundException(`Tipo(s) de serviço não encontrado(s) ou inativo(s): ${ausentes.join(', ')}.`);
        }
    }

    /**
     * Substitui os serviços ativos da OS pela lista enviada:
     * itens com `id` são atualizados, sem `id` são criados e os ausentes são desativados.
     */
    private async sincronizarServicos(tx: Prisma.TransactionClient, ordemDeServicoId: number, servicos: IServicoOS[]) {
        this.validarServicosDuplicados(servicos);
        await this.validarTiposServico(tx, servicos);

        const atuais = await tx.servico.findMany({
            where: { ordemDeServicoId, ativo: true },
            select: { id: true },
        });
        const idsAtuais = new Set(atuais.map(s => s.id));

        const mantidos = servicos.filter((s): s is IServicoOS & { id: number } => Boolean(s.id));
        const invalidos = mantidos.filter(s => !idsAtuais.has(s.id)).map(s => s.id);
        if (invalidos.length) {
            throw new NotFoundException(`Serviço(s) ${invalidos.join(', ')} não pertence(m) a esta Ordem de Serviço.`);
        }

        await tx.servico.updateMany({
            where: { ordemDeServicoId, ativo: true, id: { notIn: mantidos.map(s => s.id) } },
            data: { ativo: false },
        });

        for (const s of mantidos) {
            await tx.servico.update({
                where: { id: s.id },
                data: { tipoServicoId: s.tipoServicoId, observacao: s.observacao ?? null },
            });
        }

        const novos = servicos.filter(s => !s.id);
        if (novos.length) {
            await tx.servico.createMany({
                data: novos.map(s => ({
                    ordemDeServicoId,
                    tipoServicoId: s.tipoServicoId,
                    observacao: s.observacao,
                })),
            });
        }
    }
}
