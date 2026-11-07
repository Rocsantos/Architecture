import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiProperty } from '@nestjs/swagger';
import * as bcrypt from 'bcrypt';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { UsuarioService } from '../pessoas/usuario/usuario.service.js';

export class IAuthLogin {
    @ApiProperty({ description: 'Nome de usuário', example: 'admin' })
    @IsString({ message: 'Informe o nome de usuário' })
    @IsNotEmpty({ message: 'Informe o nome de usuário' })
    @MaxLength(63, { message: 'O nome de usuário tem no máximo 63 caracteres' })
    username!: string;

    @ApiProperty({ description: 'Senha de acesso', example: 'senha-secreta' })
    @IsString({ message: 'Informe a senha' })
    @IsNotEmpty({ message: 'Informe a senha' })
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
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly usuarioService: UsuarioService,
        private readonly jwtService: JwtService,
    ) { }

    /** Devolve o usuário sem a senha, ou null se as credenciais não conferem. O motivo vai para o log. */
    async validateUser(username: string, pass: string): Promise<any> {
        const user = await this.usuarioService.usuarioBuscarPorUsername(username);
        if (!user) {
            this.logger.warn(`Login recusado: usuário "${username}" não existe.`);
            return null;
        }
        if (!user.ativo) {
            this.logger.warn(`Login recusado: usuário "${username}" está desativado.`);
            return null;
        }
        if (!(await bcrypt.compare(pass, user.password))) {
            this.logger.warn(`Login recusado: senha incorreta para o usuário "${username}".`);
            return null;
        }
        const { password: _password, ...result } = user;
        return result;
    }

    async login(user: any) {
        const payload = { username: user.username, sub: user.id };
        return {
            access_token: this.jwtService.sign(payload),
            user,
        };
    }

    /** Dados do usuário logado com o cargo atual, para o desktop atualizar a sessão. */
    async me(id: string) {
        return this.usuarioService.usuarioBuscarPorId(id);
    }

    async register(data: IAuthRegister) {
        return this.usuarioService.usuarioCadastrar(data);
    }
}
