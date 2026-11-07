import {
    Body,
    Controller,
    Get,
    HttpException,
    InternalServerErrorException,
    Logger,
    Post,
    Req,
    ServiceUnavailableException,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { AuthService, IAuthLogin, IAuthRegister } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from './permissao.guard.js';
import ResponseDTO from '../utils/responseDTO.js';

/** Códigos do Prisma para falha de conexão com o MySQL. */
const PRISMA_SEM_CONEXAO = new Set(['P1000', 'P1001', 'P1002', 'P1017']);

function bancoIndisponivel(error: unknown): boolean {
    return (
        error instanceof Prisma.PrismaClientInitializationError ||
        (error instanceof Prisma.PrismaClientKnownRequestError && PRISMA_SEM_CONEXAO.has(error.code))
    );
}

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
    private readonly logger = new Logger(AuthController.name);

    constructor(private readonly authService: AuthService) { }

    @ApiOperation({ summary: 'Realiza login no sistema' })
    @ApiResponse({ status: 201, description: 'Login realizado. Devolve access_token e user' })
    @ApiResponse({ status: 400, description: 'Usuário ou senha não informados' })
    @ApiResponse({ status: 401, description: 'Usuário ou senha incorretos' })
    @ApiResponse({ status: 503, description: 'Banco de dados indisponível' })
    @ApiResponse({ status: 500, description: 'Erro interno ao autenticar (detalhes no log do arch-backend)' })
    @ApiBody({ type: IAuthLogin })
    @Post('login')
    async login(@Body() body: IAuthLogin) {
        try {
            const user = await this.authService.validateUser(body.username, body.password);
            if (!user) {
                // Mensagem única para usuário inexistente e senha errada, para não revelar quais usuários existem.
                // O motivo exato fica no log do backend (AuthService).
                throw new UnauthorizedException(new ResponseDTO(401, 'Usuário ou senha incorretos.', null));
            }
            return await this.authService.login(user);
        } catch (error) {
            this.tratarErro(error, 'autenticar');
        }
    }

    @ApiOperation({ summary: 'Devolve o usuário logado com o cargo e as permissões atuais' })
    @ApiBearerAuth()
    @ApiResponse({ status: 200, description: 'Usuário logado' })
    @ApiResponse({ status: 401, description: 'Não autenticado' })
    @UseGuards(JwtAuthGuard)
    @Get('me')
    async me(@Req() req: { user: { id: string } }) {
        return this.authService.me(req.user.id);
    }

    @ApiOperation({ summary: 'Registra um novo usuário (exige criar em USUARIO)' })
    @ApiBearerAuth()
    @ApiResponse({ status: 201, description: 'Registro realizado com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    @ApiResponse({ status: 401, description: 'Não autenticado' })
    @ApiResponse({ status: 409, description: 'E-mail ou usuário já em uso' })
    @ApiBody({ type: IAuthRegister })
    @RequerPermissao(ENTIDADE.USUARIO, 'criar')
    @UseGuards(JwtAuthGuard)
    @Post('register')
    async register(@Body() body: IAuthRegister) {
        try {
            return await this.authService.register(body);
        } catch (error) {
            this.tratarErro(error, 'registrar o usuário');
        }
    }

    /** Repassa erros HTTP conhecidos e traduz falhas de infraestrutura em 503 ou 500, no formato ResponseDTO. */
    private tratarErro(error: unknown, acao: string): never {
        if (error instanceof HttpException) {
            throw error;
        }
        if (bancoIndisponivel(error)) {
            this.logger.error(`Banco indisponível ao ${acao}: ${(error as Error).message}`);
            throw new ServiceUnavailableException(
                new ResponseDTO(503, 'Banco de dados indisponível. Verifique se o container arch-mysql está ativo.', null),
            );
        }
        this.logger.error(`Erro inesperado ao ${acao}`, (error as Error)?.stack ?? String(error));
        throw new InternalServerErrorException(
            new ResponseDTO(500, `Erro interno ao ${acao}. Consulte o log do container arch-backend.`, null),
        );
    }
}
