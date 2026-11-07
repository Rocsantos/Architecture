import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { UsuarioService, IUsuario, IUsuarioParcial } from './usuario.service.js';

@ApiTags('Usuários')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('usuario')
export class UsuarioController {
    constructor(private readonly usuarioService: UsuarioService) { }

    @ApiOperation({ summary: 'Busca todos os usuários com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de usuários' })
    @RequerPermissao(ENTIDADE.USUARIO, 'ver')
    @Get()
    usuarioBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.usuarioService.usuarioBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Lista id, nome e e-mail dos usuários, para os formulários. Aberto a quem está logado' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada do resumo de usuários' })
    @Get('resumo')
    usuarioBuscarResumo(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.usuarioService.usuarioBuscarResumo(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um usuário por ID' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiResponse({ status: 200, description: 'Usuário encontrado' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @RequerPermissao(ENTIDADE.USUARIO, 'ver')
    @Get(':id')
    usuarioBuscarPorId(@Param('id') id: string) {
        return this.usuarioService.usuarioBuscarPorId(id);
    }

    @ApiOperation({ summary: 'Cadastra um novo usuário. Só ADMIN atribui o cargo ADMIN' })
    @ApiBody({ type: IUsuario })
    @ApiResponse({ status: 201, description: 'Usuário cadastrado com sucesso' })
    @ApiResponse({ status: 404, description: 'Cargo não encontrado' })
    @ApiResponse({ status: 409, description: 'Email ou username já em uso' })
    @RequerPermissao(ENTIDADE.USUARIO, 'criar')
    @Post()
    usuarioCadastrar(@Body() data: IUsuario, @Req() req: { user: { id: string } }) {
        return this.usuarioService.usuarioCadastrar(data, req.user.id);
    }

    @ApiOperation({ summary: 'Atualiza um usuário. Só ADMIN altera um ADMIN ou atribui esse cargo' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiBody({ type: IUsuarioParcial })
    @ApiResponse({ status: 200, description: 'Usuário atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Usuário ou cargo não encontrado' })
    @ApiResponse({ status: 409, description: 'Email ou username conflitante, ou último ADMIN' })
    @RequerPermissao(ENTIDADE.USUARIO, 'editar')
    @Put(':id')
    usuarioAtualiza(@Param('id') id: string, @Body() data: IUsuarioParcial, @Req() req: { user: { id: string } }) {
        return this.usuarioService.usuarioAtualiza(id, data, req.user.id);
    }

    @ApiOperation({ summary: 'Reativa um usuário desativado. Só ADMIN reativa um ADMIN' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiResponse({ status: 200, description: 'Usuário reativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @RequerPermissao(ENTIDADE.USUARIO, 'editar')
    @Put(':id/reativar')
    usuarioReativar(@Param('id') id: string, @Req() req: { user: { id: string } }) {
        return this.usuarioService.usuarioReativar(id, req.user.id);
    }

    @ApiOperation({ summary: 'Desativa um usuário. Só ADMIN desativa um ADMIN' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiResponse({ status: 200, description: 'Usuário desativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @ApiResponse({ status: 409, description: 'Último ADMIN ou o próprio usuário' })
    @RequerPermissao(ENTIDADE.USUARIO, 'excluir')
    @Delete(':id')
    usuarioDeletar(@Param('id') id: string, @Req() req: { user: { id: string } }) {
        return this.usuarioService.usuarioDeletar(id, req.user.id);
    }
}
