import { Controller, Post, Body, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService, IAuthLogin, IAuthRegister } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { AdminGuard } from './admin.guard.js';
import ResponseDTO from '../utils/responseDTO.js';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) { }

    @ApiOperation({ summary: 'Realiza login no sistema' })
    @ApiResponse({ status: 200, description: 'Login realizado com sucesso' })
    @ApiResponse({ status: 401, description: 'Credenciais inválidas' })
    @ApiBody({ type: IAuthLogin })
    @Post('login')
    async login(@Body() body: IAuthLogin) {
        try {
            const user = await this.authService.validateUser(body.username, body.password);
            if (!user) {
                throw new UnauthorizedException('Credenciais inválidas');
            }
            return this.authService.login(user);
        } catch (error) {
            return new ResponseDTO(400, 'Erro no servidor', error);
        }
    }

    @ApiOperation({ summary: 'Registra um novo usuário (somente ADMIN)' })
    @ApiBearerAuth()
    @ApiResponse({ status: 201, description: 'Registro realizado com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    @ApiResponse({ status: 401, description: 'Não autenticado' })
    @ApiResponse({ status: 403, description: 'Usuário sem permissão ADMIN' })
    @ApiBody({ type: IAuthRegister })
    @UseGuards(JwtAuthGuard, AdminGuard)
    @Post('register')
    async register(@Body() body: IAuthRegister) {
        try {
            return await this.authService.register(body);
        } catch (error) {
            return new ResponseDTO(400, 'Erro no servidor', error);
        }
    }
}
