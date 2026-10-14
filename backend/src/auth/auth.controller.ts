import { Controller, Post, Body, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger'
import { AuthService } from './auth.service.js';

import type { IAuthLogin, IAuthRegister } from './auth.interface.js';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
    constructor(private authService: AuthService) { }

    @ApiOperation({ summary: 'Realiza login no sistema' })
    @ApiResponse({ status: 200, description: 'Login realizado com sucesso' })
    @ApiResponse({ status: 401, description: 'Credenciais inválidas' })
    @ApiBody({ description: 'Dados do usuário' })
    @Post('login')
    async login(@Body() body: IAuthLogin) {
        const user = await this.authService.validateUser(body.username, body.password);
        if (!user) {
            throw new UnauthorizedException('Credenciais inválidas');
        }
        return this.authService.login(user);
    }

    @ApiOperation({ summary: 'Realiza registro no sistema' })
    @ApiResponse({ status: 201, description: 'Registro realizado com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    @ApiBody({ description: 'Dados do usuário' })
    @Post('register')
    async register(@Body() body: IAuthRegister) {
        return this.authService.register(body);
    }
}
