import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody } from '@nestjs/swagger';
import { UsuarioService, IUsuario } from './usuario.service.js';

@ApiTags('Usuários')
@Controller('usuario')
export class UsuarioController {
    constructor(private readonly usuarioService: UsuarioService) { }

    @ApiOperation({ summary: 'Busca todos os usuários com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de usuários' })
    @Get()
    usuarioBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.usuarioService.usuarioBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um usuário por ID' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiResponse({ status: 200, description: 'Usuário encontrado' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @Get(':id')
    usuarioBuscarPorId(@Param('id') id: string) {
        return this.usuarioService.usuarioBuscarPorId(id);
    }

    @ApiOperation({ summary: 'Cadastra um novo usuário' })
    @ApiBody({ type: IUsuario })
    @ApiResponse({ status: 201, description: 'Usuário cadastrado com sucesso' })
    @ApiResponse({ status: 409, description: 'Email ou username já em uso' })
    @Post()
    usuarioCadastrar(@Body() data: IUsuario) {
        return this.usuarioService.usuarioCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza um usuário existente' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiBody({ type: IUsuario })
    @ApiResponse({ status: 200, description: 'Usuário atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @ApiResponse({ status: 409, description: 'Email ou username conflitante' })
    @Put(':id')
    usuarioAtualiza(@Param('id') id: string, @Body() data: IUsuario) {
        return this.usuarioService.usuarioAtualiza(id, data);
    }

    @ApiOperation({ summary: 'Deleta um usuário por ID' })
    @ApiParam({ name: 'id', description: 'ID UUID do usuário' })
    @ApiResponse({ status: 200, description: 'Usuário deletado com sucesso' })
    @ApiResponse({ status: 404, description: 'Usuário não encontrado' })
    @Delete(':id')
    usuarioDeletar(@Param('id') id: string) {
        return this.usuarioService.usuarioDeletar(id);
    }
}
