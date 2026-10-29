import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody } from '@nestjs/swagger';
import { PessoaJuridicaService, IPessoaJuridica } from './pessoaJuridica.service.js';

@ApiTags('Pessoa Jurídica')
@Controller('pj')
export class PessoaJuridicaController {
    constructor(private readonly pessoaJuridicaService: PessoaJuridicaService) { }

    @ApiOperation({ summary: 'Busca todas as pessoas jurídicas com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de pessoas jurídicas' })
    @Get()
    pessoaJuridicaBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.pessoaJuridicaService.pessoaJuridicaBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca uma pessoa jurídica por ID' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica encontrada' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @Get(':id')
    pessoaJuridicaBuscarPorId(@Param('id') id: string) {
        return this.pessoaJuridicaService.pessoaJuridicaBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra uma nova pessoa jurídica' })
    @ApiBody({ type: IPessoaJuridica })
    @ApiResponse({ status: 201, description: 'Pessoa jurídica cadastrada com sucesso' })
    @ApiResponse({ status: 409, description: 'CNPJ já cadastrado ou representante já vinculado' })
    @Post()
    pessoaJuridicaCadastrar(@Body() data: IPessoaJuridica) {
        return this.pessoaJuridicaService.pessoaJuridicaCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza uma pessoa jurídica' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiBody({ type: IPessoaJuridica })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @ApiResponse({ status: 409, description: 'CNPJ conflitante com outro cadastro' })
    @Put(':id')
    pessoaJuridicaAtualiza(@Param('id') id: string, @Body() data: IPessoaJuridica) {
        return this.pessoaJuridicaService.pessoaJuridicaAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta uma pessoa jurídica por ID' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica deletada com sucesso' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @Delete(':id')
    pessoaJuridicaDeletar(@Param('id') id: string) {
        return this.pessoaJuridicaService.pessoaJuridicaDeletar(Number(id));
    }
}
