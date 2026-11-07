import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { CARGO_ADMIN } from '../../auth/permissao.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export class ICargoPermissao {
    @ApiProperty({ description: 'ID da permissão no catálogo (GET /cargo/permissoes)', example: 1 })
    @IsInt()
    permissaoId!: number;

    @ApiProperty({ description: 'Pode consultar', example: true })
    @IsBoolean()
    ver!: boolean;

    @ApiProperty({ description: 'Pode criar', example: true })
    @IsBoolean()
    criar!: boolean;

    @ApiProperty({ description: 'Pode editar', example: true })
    @IsBoolean()
    editar!: boolean;

    @ApiProperty({ description: 'Pode excluir (desativar)', example: false })
    @IsBoolean()
    excluir!: boolean;
}

export class ICargo {
    @ApiProperty({ description: 'Nome único do cargo', example: 'Coordenador' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    nome!: string;

    @ApiPropertyOptional({ description: 'Descrição do cargo', example: 'Coordena as OS da equipe' })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    descricao?: string | null;

    @ApiProperty({ description: 'Checklist de permissões', type: [ICargoPermissao] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ICargoPermissao)
    permissoes!: ICargoPermissao[];
}

export class ICargoParcial extends PartialType(ICargo) { }

const INCLUDE_CARGO = {
    permissoes: { include: { permissao: true }, orderBy: { permissaoId: 'asc' } },
    _count: { select: { usuarios: true } },
} satisfies Prisma.CargoInclude;

@Injectable()
export class CargoService {
    constructor(private readonly prisma: PrismaService) { }

    async cargoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: { nome?: string } = {}) {
        try {
            const where: Prisma.CargoWhereInput = {
                ativo: true,
                ...(filtros.nome && { nome: { contains: filtros.nome } }),
            };
            const [total, cargos] = await Promise.all([
                this.prisma.cargo.count({ where }),
                this.prisma.cargo.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { nome: 'asc' },
                    include: INCLUDE_CARGO,
                }),
            ]);
            return { total, pagina, tamanho, cargos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Catálogo fixo das linhas do checklist. É pequeno e não muda: vem completo, sem paginação. */
    async cargoBuscarCatalogoPermissoes() {
        try {
            return await this.prisma.permissao.findMany({ orderBy: { id: 'asc' } });
        } catch (erro) {
            throw erro;
        }
    }

    async cargoBuscarPorId(id: number) {
        try {
            const cargo = await this.prisma.cargo.findFirst({ where: { id, ativo: true }, include: INCLUDE_CARGO });
            if (!cargo) {
                throw new NotFoundException(`Cargo com ID ${id} não encontrado.`);
            }
            return cargo;
        } catch (erro) {
            throw erro;
        }
    }

    async cargoCadastrar(data: ICargo) {
        try {
            await this.validarCatalogo(data.permissoes);
            return await this.prisma.cargo.create({
                data: {
                    nome: data.nome,
                    descricao: data.descricao,
                    permissoes: { create: this.semRepetidas(data.permissoes) },
                },
                include: INCLUDE_CARGO,
            });
        } catch (erro) {
            throw this.traduzirUnico(erro);
        }
    }

    async cargoAtualizar(id: number, data: ICargoParcial) {
        try {
            const atual = await this.cargoBuscarPorId(id);
            this.recusarSeAdmin(atual.nome, 'editado');
            await this.validarCatalogo(data.permissoes ?? []);

            return await this.prisma.$transaction(async (tx) => {
                for (const { permissaoId, ...acoes } of this.semRepetidas(data.permissoes ?? [])) {
                    await tx.cargoPermissao.upsert({
                        where: { cargoId_permissaoId: { cargoId: id, permissaoId } },
                        update: acoes,
                        create: { cargoId: id, permissaoId, ...acoes },
                    });
                }
                return tx.cargo.update({
                    where: { id },
                    data: {
                        ...(data.nome !== undefined && { nome: data.nome }),
                        ...(data.descricao !== undefined && { descricao: data.descricao }),
                    },
                    include: INCLUDE_CARGO,
                });
            });
        } catch (erro) {
            throw this.traduzirUnico(erro);
        }
    }

    async cargoDeletar(id: number) {
        try {
            const atual = await this.cargoBuscarPorId(id);
            this.recusarSeAdmin(atual.nome, 'desativado');
            if (atual._count.usuarios > 0) {
                throw new ConflictException('Mova os usuários deste cargo antes de desativá-lo.');
            }
            await this.prisma.cargo.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

    private recusarSeAdmin(nome: string, acao: string) {
        if (nome === CARGO_ADMIN) {
            throw new ForbiddenException(`O cargo ${CARGO_ADMIN} é fixo e não pode ser ${acao}.`);
        }
    }

    /** Recusa IDs que não existem no catálogo, em vez de deixar o erro de chave estrangeira virar 500. */
    private async validarCatalogo(permissoes: ICargoPermissao[]) {
        const ids = [...new Set(permissoes.map(p => p.permissaoId))];
        if (ids.length === 0) return;
        const encontradas = await this.prisma.permissao.count({ where: { id: { in: ids } } });
        if (encontradas !== ids.length) {
            throw new NotFoundException('Uma ou mais permissões não existem no catálogo.');
        }
    }

    /** Um cargo tem uma linha por permissão. Se a permissão se repetir, vale a última. */
    private semRepetidas(permissoes: ICargoPermissao[]) {
        return [...new Map(permissoes.map(p => [p.permissaoId, p])).values()].map(p => ({
            permissaoId: p.permissaoId,
            ver: p.ver,
            criar: p.criar,
            editar: p.editar,
            excluir: p.excluir,
        }));
    }

    private traduzirUnico(erro: unknown) {
        if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
            return new ConflictException('Já existe um cargo com este nome.');
        }
        return erro;
    }
}
