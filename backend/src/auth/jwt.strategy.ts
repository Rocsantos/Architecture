import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import ResponseDTO from '../utils/responseDTO.js';
import { jwtSecret } from './jwt.constants.js';

/** Conteúdo assinado em `AuthService.login` */
interface IJwtPayload {
    sub: string;
    username: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(private readonly prisma: PrismaService) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: jwtSecret(),
        });
    }

    /** O retorno vira `request.user` */
    async validate(payload: IJwtPayload) {
        // Um usuário desativado perde o acesso na hora, mesmo com o token ainda válido
        const usuario = await this.prisma.usuario.findUnique({
            where: { id: payload.sub },
            select: { ativo: true },
        });
        if (!usuario?.ativo) {
            throw new UnauthorizedException(new ResponseDTO(401, 'Usuário desativado. Fale com o administrador.', null));
        }
        return { id: payload.sub, username: payload.username };
    }
}
