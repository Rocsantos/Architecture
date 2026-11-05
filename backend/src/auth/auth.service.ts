import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiProperty } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { UsuarioService } from '../pessoas/usuario/usuario.service.js';

export class IAuthLogin {
    @ApiProperty({ description: 'Nome de usuário', example: 'admin' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    username!: string;

    @ApiProperty({ description: 'Senha de acesso', example: 'senha-secreta' })
    @IsString()
    @IsNotEmpty()
    password!: string;
}

export class IAuthRegister {
    @ApiProperty({ description: 'Nome de usuário', example: 'maria.silva' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(63)
    username!: string;

    @ApiProperty({ description: 'Senha de acesso (mínimo 8 caracteres)', example: 'senha-secreta' })
    @IsString()
    @MinLength(8)
    password!: string;

    @ApiProperty({ description: 'E-mail do usuário', example: 'maria@escritorio.com.br' })
    @IsEmail()
    @MaxLength(255)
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
