import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { PessoaFisicaService, IPessoaFisica, IPessoaFisicaParcial } from './pessoaFisica.service.js';

@ApiTags('Pessoa Física')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('pf')
export class PessoaFisicaController {
    constructor(private readonly pessoaFisicaService: PessoaFisicaService) { }

    @ApiOperation({ summary: 'Busca todas as pessoas físicas com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de pessoas físicas' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    pessoaFisicaBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.pessoaFisicaService.pessoaFisicaBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca uma pessoa física por ID' })
    @ApiParam({ name: 'id', description: 'ID da pessoa física' })
    @ApiResponse({ status: 200, description: 'Pessoa física encontrada' })
    @ApiResponse({ status: 404, description: 'Pessoa física não encontrada' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    pessoaFisicaBuscarPorId(@Param('id') id: string) {
        return this.pessoaFisicaService.pessoaFisicaBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra uma nova pessoa física' })
    @ApiBody({ type: IPessoaFisica })
    @ApiResponse({ status: 201, description: 'Pessoa física cadastrada com sucesso' })
    @ApiResponse({ status: 409, description: 'CPF já cadastrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post()
    pessoaFisicaCadastrar(@Body() data: IPessoaFisica) {
        return this.pessoaFisicaService.pessoaFisicaCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza uma pessoa física' })
    @ApiParam({ name: 'id', description: 'ID da pessoa física' })
    @ApiBody({ type: IPessoaFisicaParcial })
    @ApiResponse({ status: 200, description: 'Pessoa física atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Pessoa física não encontrada' })
    @ApiResponse({ status: 409, description: 'CPF conflitante com outro cadastro' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Put(':id')
    pessoaFisicaAtualiza(@Param('id') id: string, @Body() data: IPessoaFisicaParcial) {
        return this.pessoaFisicaService.pessoaFisicaAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta uma pessoa física por ID' })
    @ApiParam({ name: 'id', description: 'ID da pessoa física' })
    @ApiResponse({ status: 200, description: 'Pessoa física deletada com sucesso' })
    @ApiResponse({ status: 404, description: 'Pessoa física não encontrada' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    pessoaFisicaDeletar(@Param('id') id: string) {
        return this.pessoaFisicaService.pessoaFisicaDeletar(Number(id));
    }
}
