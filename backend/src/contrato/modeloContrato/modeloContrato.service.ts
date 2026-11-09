import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CAMPOS_MESCLAGEM, camposDesconhecidos } from '../mesclagem.js';

/** Limite do texto de modelos, versões e aditivos. A coluna é MEDIUMTEXT. */
export const TAMANHO_MAXIMO_TEXTO = 100_000;

export class IModeloContrato {
    @ApiProperty({ description: 'Título do modelo', example: 'Contrato de projeto residencial' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo!: string;

    @ApiProperty({ description: 'ID do tipo de serviço pai ao qual o modelo se aplica', example: 1 })
    @IsInt()
    tipoServicoId!: number;

    @ApiProperty({
        description: 'Texto do contrato. Aceita os campos de GET /modelo-contrato/campos, como {{cliente.nome}}',
        example: 'CONTRATANTE: {{cliente.nome}}, inscrito sob o nº {{cliente.documento}}.',
    })
    @IsString()
    @IsNotEmpty()
    @MaxLength(TAMANHO_MAXIMO_TEXTO)
    texto!: string;

    @ApiPropertyOptional({ description: 'Modelo sugerido para o tipo de serviço. Desmarca o padrão anterior do tipo', example: true })
    @IsOptional()
    @IsBoolean()
    padrao?: boolean;
}

export class IModeloContratoParcial extends PartialType(IModeloContrato) { }

export interface IModeloContratoFiltro {
    tipoServicoId?: number;
    titulo?: string;
}

const INCLUDE_MODELO = {
    tipoServico: { select: { id: true, titulo: true } },
} satisfies Prisma.ModeloContratoInclude;

@Injectable()
export class ModeloContratoService {
    constructor(private readonly prisma: PrismaService) { }

    /** Lista sem o texto, que pode ser longo. O texto vem em `modeloContratoBuscarPorId`. */
    async modeloContratoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IModeloContratoFiltro = {}) {
        try {
            const where: Prisma.ModeloContratoWhereInput = {
                ativo: true,
                ...(filtros.tipoServicoId && { tipoServicoId: filtros.tipoServicoId }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
            };
            const [total, modelos] = await Promise.all([
                this.prisma.modeloContrato.count({ where }),
                this.prisma.modeloContrato.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: [{ padrao: 'desc' }, { titulo: 'asc' }],
                    omit: { texto: true },
                    include: INCLUDE_MODELO,
                }),
            ]);
            return { total, pagina, tamanho, modelos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Campos de mesclagem aceitos no texto. Lista fixa, sem paginação. */
    modeloContratoBuscarCampos() {
        try {
            return CAMPOS_MESCLAGEM;
        } catch (erro) {
            throw erro;
        }
    }

    async modeloContratoBuscarPorId(id: number) {
        try {
            const modelo = await this.prisma.modeloContrato.findFirst({ where: { id, ativo: true }, include: INCLUDE_MODELO });
            if (!modelo) {
                throw new NotFoundException(`Modelo de contrato com ID ${id} não encontrado.`);
            }
            return modelo;
        } catch (erro) {
            throw erro;
        }
    }

    async modeloContratoCadastrar(data: IModeloContrato) {
        try {
            await this.validarTipoServico(data.tipoServicoId);
            validarCampos(data.texto);

            return await this.prisma.$transaction(async (tx) => {
                if (data.padrao) await this.desmarcarPadrao(tx, data.tipoServicoId);
                return tx.modeloContrato.create({
                    data: {
                        titulo: data.titulo,
                        tipoServicoId: data.tipoServicoId,
                        texto: data.texto,
                        padrao: data.padrao ?? false,
                    },
                    include: INCLUDE_MODELO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    async modeloContratoAtualizar(id: number, data: IModeloContratoParcial) {
        try {
            const atual = await this.modeloContratoBuscarPorId(id);
            if (data.tipoServicoId !== undefined) await this.validarTipoServico(data.tipoServicoId);
            if (data.texto !== undefined) validarCampos(data.texto);

            const tipoServicoId = data.tipoServicoId ?? atual.tipoServicoId;
            const padrao = data.padrao ?? atual.padrao;

            return await this.prisma.$transaction(async (tx) => {
                if (padrao) await this.desmarcarPadrao(tx, tipoServicoId, id);
                return tx.modeloContrato.update({
                    where: { id },
                    data: {
                        ...(data.titulo !== undefined && { titulo: data.titulo }),
                        ...(data.texto !== undefined && { texto: data.texto }),
                        ...(data.padrao !== undefined && { padrao: data.padrao }),
                        tipoServicoId,
                    },
                    include: INCLUDE_MODELO,
                });
            });
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o modelo. Contratos que já o usam continuam ligados a ele. */
    async modeloContratoDeletar(id: number) {
        try {
            await this.modeloContratoBuscarPorId(id);
            await this.prisma.modeloContrato.update({ where: { id }, data: { ativo: false, padrao: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private async validarTipoServico(tipoServicoId: number) {
        const tipo = await this.prisma.tipoServico.findFirst({ where: { id: tipoServicoId, ativo: true }, select: { id: true } });
        if (!tipo) {
            throw new NotFoundException(`Tipo de serviço com ID ${tipoServicoId} não encontrado.`);
        }
    }

    /** Um tipo de serviço tem no máximo um modelo padrão. */
    private desmarcarPadrao(tx: Prisma.TransactionClient, tipoServicoId: number, excetoId?: number) {
        return tx.modeloContrato.updateMany({
            where: { tipoServicoId, padrao: true, ...(excetoId && { id: { not: excetoId } }) },
            data: { padrao: false },
        });
    }
}

/** Recusa campos que não existem, para que um erro de digitação não chegue ao contrato. */
export function validarCampos(texto: string) {
    const desconhecidos = camposDesconhecidos(texto);
    if (desconhecidos.length > 0) {
        throw new BadRequestException(
            `Campos de mesclagem desconhecidos: ${desconhecidos.map(c => `{{${c}}}`).join(', ')}. ` +
            'Veja a lista em GET /modelo-contrato/campos.',
        );
    }
}
