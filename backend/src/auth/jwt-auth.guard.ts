import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import ResponseDTO from '../utils/responseDTO.js';

/** Explica em português por que o token foi recusado (`info` vem do passport-jwt). */
function motivoToken(info: unknown): string {
    const nome = (info as Error | undefined)?.name;
    if (nome === 'TokenExpiredError') return 'Sessão expirada. Faça login novamente.';
    if (nome === 'JsonWebTokenError' || nome === 'NotBeforeError') return 'Token de acesso inválido. Faça login novamente.';
    return 'Token de acesso não informado. Faça login para continuar.';
}

/** Exige um token JWT válido no header Authorization: Bearer <token> */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
    handleRequest<TUser>(err: unknown, user: TUser | false, info: unknown): TUser {
        if (err) throw err;
        if (!user) {
            throw new UnauthorizedException(new ResponseDTO(401, motivoToken(info), null));
        }
        return user;
    }
}
