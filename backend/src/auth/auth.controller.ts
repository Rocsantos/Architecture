import { Controller, Post, Body, UnauthorizedException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { AuthService, IAuthLogin, IAuthRegister } from './auth.service.js';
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

    @ApiOperation({ summary: 'Realiza registro no sistema' })
    @ApiResponse({ status: 201, description: 'Registro realizado com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    @ApiBody({ type: IAuthRegister })
    @Post('register')
    async register(@Body() body: IAuthRegister) {
        try {
            return await this.authService.register(body);
        } catch (error) {
            return new ResponseDTO(400, 'Erro no servidor', error);
        }
    }
}
