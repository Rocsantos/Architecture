import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { EnderecoService, IEndereco, IEnderecoParcial, IImovelCliente } from './endereco.service.js';

@ApiTags('Endereços e Imóveis')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('endereco')
export class EnderecoController {
    constructor(private readonly enderecoService: EnderecoService) { }

    @ApiOperation({ summary: 'Busca todos os endereços ativos com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de endereços' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    enderecoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.enderecoService.enderecoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um endereço por ID' })
    @ApiParam({ name: 'id', description: 'ID do endereço' })
    @ApiResponse({ status: 200, description: 'Endereço encontrado' })
    @ApiResponse({ status: 404, description: 'Endereço não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    enderecoBuscarPorId(@Param('id') id: string) {
        return this.enderecoService.enderecoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Busca os imóveis vinculados a um cliente' })
    @ApiParam({ name: 'clienteId', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Lista de imóveis do cliente' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get('cliente/:clienteId')
    enderecoBuscarImoveisPorCliente(@Param('clienteId') clienteId: string) {
        return this.enderecoService.enderecoBuscarImoveisPorCliente(Number(clienteId));
    }

    @ApiOperation({ summary: 'Cadastra um novo endereço com opção de vincular a cliente' })
    @ApiBody({ type: IEndereco })
    @ApiResponse({ status: 201, description: 'Endereço cadastrado com sucesso' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post()
    enderecoCadastrar(@Body() data: IEndereco) {
        return this.enderecoService.enderecoCadastrar(data);
    }

    @ApiOperation({ summary: 'Vincula um endereço existente como imóvel de um cliente' })
    @ApiBody({ type: IImovelCliente })
    @ApiResponse({ status: 201, description: 'Imóvel vinculado com sucesso' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post('vincular-imovel')
    enderecoVincularImovel(@Body() data: IImovelCliente) {
        return this.enderecoService.enderecoVincularImovel(data);
    }

    @ApiOperation({ summary: 'Atualiza um endereço existente' })
    @ApiParam({ name: 'id', description: 'ID do endereço' })
    @ApiBody({ type: IEnderecoParcial })
    @ApiResponse({ status: 200, description: 'Endereço atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Endereço não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Put(':id')
    enderecoAtualiza(@Param('id') id: string, @Body() data: IEnderecoParcial) {
        return this.enderecoService.enderecoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) um endereço por ID' })
    @ApiParam({ name: 'id', description: 'ID do endereço' })
    @ApiResponse({ status: 200, description: 'Endereço desativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Endereço não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    enderecoDeletar(@Param('id') id: string) {
        return this.enderecoService.enderecoDeletar(Number(id));
    }
}
