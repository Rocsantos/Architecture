import {
    applyDecorators,
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    SetMetadata,
    UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';

/** Valores de `Permissao.entidade`, o catálogo do checklist populado no seed. Cada um agrupa as tabelas de um assunto. */
export const ENTIDADE = {
    /** Inclui PF, PJ e imóvel */
    CLIENTE: 'CLIENTE',
    /** Interessados que ainda não são clientes. Converter em cliente exige criar em CLIENTE */
    LEAD: 'LEAD',
    /** Inclui o serviço da OS */
    OS: 'OS',
    DOCUMENTO: 'DOCUMENTO',
    /** Inclui associações, fases e etapas (os templates do fluxograma) */
    TIPO_SERVICO: 'TIPO_SERVICO',
    SITUACAO: 'SITUACAO',
    USUARIO: 'USUARIO',
    CARGO: 'CARGO',
    CONFIGURACAO: 'CONFIGURACAO',
    /** Inclui versões, aditivos e o PDF assinado */
    CONTRATO: 'CONTRATO',
    MODELO_CONTRATO: 'MODELO_CONTRATO',
    /** Inclui a linha do tempo (fluxograma) do projeto */
    PROJETO: 'PROJETO',
    /** Catálogo de tags. Marcar tags numa OS segue a regra por registro da OS */
    TAG: 'TAG',
    /** Briefings de clientes e leads, com as respostas e o relatório (ADR 016) */
    BRIEFING: 'BRIEFING',
    /** Modelos de briefing: os formulários reutilizados nos briefings */
    MODELO_BRIEFING: 'MODELO_BRIEFING',
} as const;

export type Entidade = (typeof ENTIDADE)[keyof typeof ENTIDADE];
export type Acao = 'ver' | 'criar' | 'editar' | 'excluir';

/** Cargo fixo: tem todas as permissões e não pode ser editado nem desativado. */
export const CARGO_ADMIN = 'ADMIN';

export const PERMISSAO_METADATA = 'permissao';

interface PermissaoExigida {
    entidade: Entidade;
    acoes: Acao[];
}

/**
 * Indica se o cargo do usuário permite alguma das ações na entidade. O cargo ADMIN pode tudo.
 * Usuário ou cargo inativo não pode nada. Consulta o banco, para que uma mudança de cargo valha na hora.
 */
export async function cargoPermite(prisma: PrismaService, usuarioId: string, entidade: Entidade, ...acoes: Acao[]): Promise<boolean> {
    const usuario = await prisma.usuario.findUnique({
        where: { id: usuarioId },
        select: {
            ativo: true,
            cargo: {
                select: {
                    nome: true,
                    ativo: true,
                    permissoes: { where: { permissao: { entidade } } },
                },
            },
        },
    });
    const cargo = usuario?.cargo;
    if (!usuario?.ativo || !cargo?.ativo) return false;
    if (cargo.nome === CARGO_ADMIN) return true;
    const permissao = cargo.permissoes[0];
    return Boolean(permissao && acoes.some(acao => permissao[acao]));
}

/**
 * Permite o acesso a quem tem alguma das ações na entidade.
 * Deve rodar após o JwtAuthGuard, que popula `request.user`.
 * O cargo é consultado no banco para refletir alterações sem exigir novo login.
 */
@Injectable()
export class PermissaoGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly prisma: PrismaService,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const exigida = this.reflector.getAllAndOverride<PermissaoExigida>(PERMISSAO_METADATA, [
            context.getHandler(),
            context.getClass(),
        ]);
        const { user } = context.switchToHttp().getRequest();

        if (exigida && user?.id && await cargoPermite(this.prisma, user.id, exigida.entidade, ...exigida.acoes)) {
            return true;
        }
        throw new ForbiddenException('Você não tem permissão para realizar esta ação.');
    }
}

/**
 * Restringe a rota a quem tem alguma das ações na entidade e documenta o 403 no Swagger.
 * Numa rota sem JwtAuthGuard na classe, deve ficar acima do `@UseGuards(JwtAuthGuard)`.
 */
export const RequerPermissao = (entidade: Entidade, ...acoes: Acao[]) =>
    applyDecorators(
        SetMetadata(PERMISSAO_METADATA, { entidade, acoes } satisfies PermissaoExigida),
        UseGuards(PermissaoGuard),
        ApiResponse({ status: 403, description: `Exige ${acoes.join(' ou ')} em ${entidade}` }),
    );
