import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const PERMISSAO_ADMIN = 'ADMIN';

/**
 * Permite o acesso somente a usuários com a permissão ADMIN.
 * Deve ser usado após o JwtAuthGuard, que popula `request.user`.
 * A permissão é consultada no banco para refletir alterações sem exigir novo login.
 */
@Injectable()
export class AdminGuard implements CanActivate {
    constructor(private readonly prisma: PrismaService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const { user } = context.switchToHttp().getRequest();

        const usuario = user?.id
            ? await this.prisma.usuario.findUnique({
                where: { id: user.id },
                include: { permissao: true },
            })
            : null;

        if (usuario?.permissao?.name !== PERMISSAO_ADMIN) {
            throw new ForbiddenException('Apenas administradores podem realizar esta ação.');
        }
        return true;
    }
}
