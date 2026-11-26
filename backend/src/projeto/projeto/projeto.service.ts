import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { INCLUDE_OS } from '../ordemDeServico/ordemDeServico.service.js';
import { CLIENTE_RESUMO } from '../../pessoas/cliente/cliente.service.js';
import { IMOVEL_RESUMO } from '../imovel/imovel.service.js';

/** O projeto nasce na assinatura do contrato (ADR 013): só título e observação mudam depois. */
export class IProjetoParcial {
    @ApiPropertyOptional({ description: 'Título do projeto', example: 'Reforma da residência' })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    titulo?: string;

    @ApiPropertyOptional({ description: 'Observação interna', example: 'Cliente pediu prioridade na aprovação', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    observacao?: string | null;
}

export interface IProjetoFiltro {
    clienteId?: number;
    titulo?: string;
    /** Projetos com alguma OS ativa em que o usuário é responsável ou revisor */
    usuarioId?: string;
    tipoServicoId?: number;
}

const INCLUDE_PROJETO_LISTA = {
    contrato: {
        select: {
            id: true,
            titulo: true,
            cliente: CLIENTE_RESUMO,
            pj: { select: { id: true, razaoSocial: true, cnpj: true } },
            // Cada imóvel com os tipos marcados e os pais de cada tipo, para a tela agrupar os filhos (ADRs 012 e 016)
            imoveis: {
                orderBy: { ordem: 'asc' },
                include: {
                    imovel: IMOVEL_RESUMO,
                    tiposServico: { include: { tipoServico: { select: { id: true, titulo: true, referentes: { select: { servicoPaiId: true } } } } } },
                },
            },
        },
    },
    _count: { select: { ordensDeServico: { where: { ativo: true } } } },
} satisfies Prisma.ProjetoInclude;

const INCLUDE_PROJETO = {
    ...INCLUDE_PROJETO_LISTA,
    ordensDeServico: { where: { ativo: true }, include: INCLUDE_OS, orderBy: { dataPrazo: 'asc' } },
} satisfies Prisma.ProjetoInclude;

@Injectable()
export class ProjetoService {
    constructor(private readonly prisma: PrismaService) { }

    async projetoBuscarTodos(pagina: number = 1, tamanho: number = 10, filtros: IProjetoFiltro = {}) {
        try {
            const contrato: Prisma.ContratoWhereInput = {
                ...(filtros.clienteId && { clienteId: filtros.clienteId }),
                ...(filtros.tipoServicoId && { tiposServico: { some: { tipoServicoId: filtros.tipoServicoId } } }),
            };
            const where: Prisma.ProjetoWhereInput = {
                ativo: true,
                ...(Object.keys(contrato).length > 0 && { contrato }),
                ...(filtros.titulo && { titulo: { contains: filtros.titulo } }),
                ...(filtros.usuarioId && {
                    ordensDeServico: {
                        some: { ativo: true, OR: [{ responsavelId: filtros.usuarioId }, { revisorId: filtros.usuarioId }] },
                    },
                }),
            };
            const [total, projetos] = await Promise.all([
                this.prisma.projeto.count({ where }),
                this.prisma.projeto.findMany({
                    where,
                    skip: (pagina - 1) * tamanho,
                    take: tamanho,
                    orderBy: { id: 'desc' },
                    include: INCLUDE_PROJETO_LISTA,
                }),
            ]);
            return { total, pagina, tamanho, projetos };
        } catch (erro) {
            throw erro;
        }
    }

    /** Projeto com o contrato e as OS ativas, pelo prazo */
    async projetoBuscarPorId(id: number, client: Prisma.TransactionClient = this.prisma) {
        try {
            const projeto = await client.projeto.findFirst({ where: { id, ativo: true }, include: INCLUDE_PROJETO });
            if (!projeto) {
                throw new NotFoundException(`Projeto com ID ${id} não encontrado.`);
            }
            return projeto;
        } catch (erro) {
            throw erro;
        }
    }

    async projetoAtualizar(id: number, data: IProjetoParcial) {
        try {
            await this.projetoBuscarPorId(id);
            await this.prisma.projeto.update({
                where: { id },
                data: {
                    ...(data.titulo !== undefined && { titulo: data.titulo }),
                    ...(data.observacao !== undefined && { observacao: data.observacao }),
                },
            });
            return await this.projetoBuscarPorId(id);
        } catch (erro) {
            throw erro;
        }
    }

    /** Desativa o projeto. As OS precisam ser desativadas antes, para não ficarem soltas. */
    async projetoDeletar(id: number) {
        try {
            const projeto = await this.projetoBuscarPorId(id);
            if (projeto._count.ordensDeServico > 0) {
                throw new ConflictException('Desative as OS do projeto antes de desativá-lo.');
            }
            await this.prisma.projeto.update({ where: { id }, data: { ativo: false } });
            return { id };
        } catch (erro) {
            throw erro;
        }
    }

}
