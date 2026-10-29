import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiProperty } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { UsuarioService } from '../pessoas/usuario/usuario.service.js';

export class IAuthLogin {
    @ApiProperty({ description: 'Nome de usuário' })
    username!: string;

    @ApiProperty({ description: 'Senha de acesso' })
    password!: string;
}

export class IAuthRegister {
    @ApiProperty({ description: 'Nome de usuário' })
    username!: string;

    @ApiProperty({ description: 'Senha de acesso' })
    password!: string;

    @ApiProperty({ description: 'E-mail do usuário' })
    email!: string;
}

@Injectable()
export class AuthService {
    constructor(
        private readonly usuarioService: UsuarioService,
        private readonly jwtService: JwtService,
    ) { }

    async validateUser(username: string, pass: string): Promise<any> {
        const user = await this.usuarioService.usuarioBuscarPorUsername(username);
        if (user && (await bcrypt.compare(pass, user.password))) {
            const { password: _password, ...result } = user;
            return result;
        }
        return null;
    }

    async login(user: any) {
        const payload = { username: user.username, sub: user.id };
        return {
            access_token: this.jwtService.sign(payload),
            user,
        };
    }

    async register(data: IAuthRegister) {
        return this.usuarioService.usuarioCadastrar(data);
    }
}
