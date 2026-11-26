import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
    ArrayNotEmpty,
    IsArray,
    IsBoolean,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    ValidateNested,
} from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CampoNormalizado, TIPO_CAMPO, validarEstrutura } from '../campos.js';

/** Campo do formulário. Só o grupo tem `campos` dentro (ADR 016) */
export class ICampoModeloBriefing {
    @ApiProperty({ description: 'Código do tipo de campo (GET /modelo-briefing/tipos-campo)', example: 'NUMERO', enum: Object.values(TIPO_CAMPO) })
    @IsString()
    @IsIn(Object.values(TIPO_CAMPO))
    tipo!: string;

    @ApiProperty({ description: 'Pergunta ou rótulo do campo', example: 'Quartos' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    rotulo!: string;

    @ApiProperty({ description: 'Chave do campo de mesclagem {{briefing.chave}}, única no modelo', example: 'quartos' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    chave!: string;

    @ApiPropertyOptional({ description: 'Texto de ajuda abaixo do campo', example: 'Conte as suítes também', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    ajuda?: string | null;

    @ApiPropertyOptional({ description: 'Resposta obrigatória. No grupo: ao menos uma repetição', default: false })
    @IsOptional()
    @IsBoolean()
    obrigatorio?: boolean;

    @ApiPropertyOptional({ description: 'Checklist: cada opção marcada pede uma quantidade', default: false })
    @IsOptional()
    @IsBoolean()
    comQuantidade?: boolean;

    @ApiPropertyOptional({ description: 'Opções da seleção e do checklist, na ordem', example: ['Piscina', 'Churrasqueira'], type: [String] })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    opcoes?: string[] | null;

    @ApiPropertyOptional({ description: 'Campos dentro do grupo, na ordem. Só no tipo GRUPO', type: () => [ICampoModeloBriefing] })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ICampoModeloBriefing)
    campos?: ICampoModeloBriefing[];
}

export class IModeloBriefing {
    @ApiProperty({ description: 'Título do modelo, único', example: 'Briefing residencial' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiPropertyOptional({ description: 'Para que serve o modelo', example: 'Casas novas e reformas', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiPropertyOptional({ description: 'Tipo de serviço a que o modelo se destina', example: 1, nullable: true })
    @IsOptional()
    @IsInt()
    tipoServicoId?: number | null;

    @ApiProperty({ description: 'Campos do formulário, na ordem', type: [ICampoModeloBriefing] })
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => ICampoModeloBriefing)
    campos!: ICampoModeloBriefing[];
}

export class IModeloBriefingParcial extends PartialType(IModeloBriefing) { }

export interface IModeloBriefingFiltro {
    titulo?: string;
    tipoServicoId?: number;
}

const TIPO_CAMPO_INCLUDE = { select: { id: true, codigo: true, nome: true } } as const;

/** Campos de primeiro nível, cada grupo com os campos de dentro, na ordem */
export const CAMPOS_EM_ARVORE = {
    where: { paiId: null },
    orderBy: { ordem: 'asc' },
    include: { tipoCampo: TIPO_CAMPO_INCLUDE, filhos: { orderBy: { ordem: 'asc' }, include: { tipoCampo: TIPO_CAMPO_INCLUDE } } },
} satisfies Prisma.ModeloBriefing$camposArgs;

const INCLUDE_MODELO = {
    tipoServico: { select: { id: true, titulo: true } },
    campos: CAMPOS_EM_ARVORE,
} satisfies Prisma.ModeloBriefingInclude;

@Injectable()
export class ModeloBriefingService {
    constructor(private readonly prisma: PrismaService) { }

    async modeloBriefingBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IModeloBriefingFiltro = {}) {
        try {
            const titulo = filtros.titulo?.trim();
            const where: Prisma.ModeloBriefingWhereInput = {
                ativo: true,
                ...(titulo && { titulo: { contains: titulo } }),
                ...(filtros.tipoServicoId && { tipoServicoId: filtros.tipoServicoId }),
            };
            const [total, modelos] = await Promise.all([
                this.prisma.modeloBriefing.count({ where }),
                this.prisma.modeloBriefing.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { titulo: 'asc' },
                    include: { tipoServico: { select: { id: true, titulo: true } }, _count: { select: { campos: true, briefings: true } } },
                }),
            ]);
            return { total, pagina, tamanho, modelos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Tipos de campo do formulário (tabela de apoio) */
    async modeloBriefingBuscarTiposCampo() {
        try {
            return await this.prisma.tipoCampoBriefing.findMany({ orderBy: { id: 'asc' } });
        } catch (erro) {
            throw erro;
        }
    }

    async modeloBriefingBuscarPorId(id: number) {
        try {
            const modelo = await this.prisma.modeloBriefing.findFirst({ where: { id, ativo: true }, include: INCLUDE_MODELO });
            if (!modelo) {
                throw new NotFoundException(`Modelo de briefing com ID ${id} não encontrado.`);
            }
            return modelo;
        } catch (erro) {
            throw erro;
        }
    }

    async modeloBriefingCadastrar(data: IModeloBriefing) {
        try {
            const titulo = data.titulo.trim();
            await this.validarTitulo(titulo);
            if (data.tipoServicoId) await this.validarTipoServico(data.tipoServicoId);
            const campos = validarEstrutura(data.campos);
            const tipos = await this.idsDosTipos();

            return await this.prisma.$transaction(async (tx) => {
                const modelo = await tx.modeloBriefing.create({
                    data: { titulo, descricao: data.descricao?.trim() || null, tipoServicoId: data.tipoServicoId ?? null },
                    select: { id: true },
                });
                await gravarCampos(tx, campos, tipos, { modeloBriefingId: modelo.id });
                return tx.modeloBriefing.findUniqueOrThrow({ where: { id: modelo.id }, include: INCLUDE_MODELO });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Com `campos`, o formulário inteiro é substituído. Briefings já criados têm a cópia deles e não mudam. */
    async modeloBriefingAtualizar(id: number, data: IModeloBriefingParcial) {
        try {
            const atual = await this.modeloBriefingBuscarPorId(id);
            const titulo = data.titulo?.trim();
            if (titulo && titulo !== atual.titulo) await this.validarTitulo(titulo, id);
            if (data.tipoServicoId) await this.validarTipoServico(data.tipoServicoId);
            const campos = data.campos ? validarEstrutura(data.campos) : null;
            const tipos = campos ? await this.idsDosTipos() : null;

            return await this.prisma.$transaction(async (tx) => {
                if (campos && tipos) {
                    // Os de dentro dos grupos primeiro, por causa da chave do grupo
                    await tx.campoModeloBriefing.deleteMany({ where: { modeloBriefingId: id, paiId: { not: null } } });
                    await tx.campoModeloBriefing.deleteMany({ where: { modeloBriefingId: id } });
                    await gravarCampos(tx, campos, tipos, { modeloBriefingId: id });
                }
                return tx.modeloBriefing.update({
                    where: { id },
                    data: {
                        ...(titulo && { titulo }),
                        ...(data.descricao !== undefined && { descricao: data.descricao?.trim() || null }),
                        ...(data.tipoServicoId !== undefined && { tipoServicoId: data.tipoServicoId }),
                    },
                    include: INCLUDE_MODELO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o modelo. Os briefings feitos com ele continuam com a cópia dos campos. */
    async modeloBriefingDeletar(id: number) {
        try {
            await this.modeloBriefingBuscarPorId(id);
            await this.prisma.modeloBriefing.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarTitulo(titulo: string, id?: number) {
        const existente = await this.prisma.modeloBriefing.findUnique({ where: { titulo }, select: { id: true, ativo: true } });
        if (existente && existente.id !== id) {
            throw new ConflictException(existente.ativo
                ? `Modelo de briefing com o título '${titulo}' já existe.`
                : `Existe um modelo desativado com o título '${titulo}': escolha outro título.`);
        }
    }

    private async validarTipoServico(tipoServicoId: number) {
        const tipo = await this.prisma.tipoServico.findFirst({ where: { id: tipoServicoId, ativo: true }, select: { id: true } });
        if (!tipo) {
            throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
        }
    }

    /** Id de cada tipo de campo pelo código. Sem o seed, a tabela de apoio está vazia */
    private async idsDosTipos() {
        const tipos = await this.prisma.tipoCampoBriefing.findMany({ select: { id: true, codigo: true } });
        if (tipos.length < Object.keys(TIPO_CAMPO).length) {
            throw new BadRequestException('Tipos de campo do briefing não cadastrados. Rode o seed: npx prisma db seed.');
        }
        return new Map(tipos.map(t => [t.codigo, t.id]));
    }
}

/**
 * Grava a árvore de campos, do modelo ou do briefing (cópia). `dono`: `modeloBriefingId` ou `briefingId`.
 * Exportada para a criação do briefing.
 */
export async function gravarCampos(
    tx: Prisma.TransactionClient,
    campos: CampoNormalizado[],
    tipos: Map<string, number>,
    dono: { modeloBriefingId: number } | { briefingId: number },
) {
    const dados = (campo: CampoNormalizado, ordem: number, paiId: number | null) => ({
        paiId,
        tipoCampoId: tipos.get(campo.tipo) as number,
        rotulo: campo.rotulo,
        chave: campo.chave,
        ajuda: campo.ajuda,
        obrigatorio: campo.obrigatorio,
        comQuantidade: campo.comQuantidade,
        opcoes: campo.opcoes ?? Prisma.DbNull,
        ordem,
    });
    for (const [ordem, campo] of campos.entries()) {
        const pai = 'modeloBriefingId' in dono
            ? await tx.campoModeloBriefing.create({ data: { ...dados(campo, ordem + 1, null), modeloBriefingId: dono.modeloBriefingId }, select: { id: true } })
            : await tx.campoBriefing.create({ data: { ...dados(campo, ordem + 1, null), briefingId: dono.briefingId }, select: { id: true } });
        for (const [ordemFilho, filho] of campo.campos.entries()) {
            if ('modeloBriefingId' in dono) {
                await tx.campoModeloBriefing.create({ data: { ...dados(filho, ordemFilho + 1, pai.id), modeloBriefingId: dono.modeloBriefingId } });
            } else {
                await tx.campoBriefing.create({ data: { ...dados(filho, ordemFilho + 1, pai.id), briefingId: dono.briefingId } });
            }
        }
    }
}
