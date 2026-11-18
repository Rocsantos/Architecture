import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { IImovel, IImovelParcial, ImovelService } from './imovel.service.js';

@ApiTags('Imóveis')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('imovel')
export class ImovelController {
    constructor(private readonly imovelService: ImovelService) { }

    @ApiOperation({ summary: 'Busca os imóveis ativos, para listar os de um cliente ou achar um já cadastrado e vinculá-lo' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'busca', required: false, type: String, description: 'Logradouro, número, complemento, bairro, cidade ou CEP', example: 'Paulista' })
    @ApiQuery({ name: 'clienteId', required: false, type: Number, description: 'Só os imóveis vinculados ao cliente', example: 1 })
    @ApiResponse({ status: 200, description: 'Lista paginada de imóveis' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    async imovelBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('busca') busca?: string,
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
    ) {
        return responder(HttpStatus.OK, 'Imóveis encontrados.', async () => {
            const { imoveis, total } = await this.imovelService.imovelBuscarTodos(pagina, tamanho, { busca, clienteId });
            return new ResponseDTO(HttpStatus.OK, 'Imóveis encontrados.', imoveis, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista os tipos de imóvel (casa, apartamento, terreno, comercial)' })
    @ApiResponse({ status: 200, description: 'Tipos de imóvel' })
    @Get('tipos')
    async imovelBuscarTipos() {
        return responder(HttpStatus.OK, 'Tipos de imóvel.', () => this.imovelService.imovelBuscarTipos());
    }

    @ApiOperation({ summary: 'Busca um imóvel com proprietário, clientes e documentos' })
    @ApiParam({ name: 'id', description: 'ID do imóvel' })
    @ApiResponse({ status: 200, description: 'Imóvel encontrado' })
    @ApiResponse({ status: 404, description: 'Imóvel não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    async imovelBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Imóvel encontrado.', () => this.imovelService.imovelBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um imóvel, com o proprietário opcional, vinculado a um ou mais clientes' })
    @ApiBody({ type: IImovel })
    @ApiResponse({ status: 201, description: 'Imóvel cadastrado' })
    @ApiResponse({ status: 400, description: 'Sem cliente, ou proprietário pessoa física e empresa ao mesmo tempo' })
    @ApiResponse({ status: 404, description: 'Cliente, tipo, meio de contato ou proprietário não encontrado' })
    @ApiResponse({ status: 409, description: 'CPF do proprietário já usado por outra pessoa' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post()
    async imovelCadastrar(@Body() data: IImovel) {
        return responder(HttpStatus.CREATED, 'Imóvel cadastrado.', () => this.imovelService.imovelCadastrar(data));
    }

    @ApiOperation({ summary: 'Vincula um imóvel já cadastrado a mais um cliente' })
    @ApiParam({ name: 'id', description: 'ID do imóvel' })
    @ApiParam({ name: 'clienteId', description: 'ID do cliente' })
    @ApiResponse({ status: 201, description: 'Imóvel vinculado' })
    @ApiResponse({ status: 404, description: 'Imóvel ou cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post(':id/clientes/:clienteId')
    async imovelVincularCliente(@Param('id', ParseIntPipe) id: number, @Param('clienteId', ParseIntPipe) clienteId: number) {
        return responder(HttpStatus.CREATED, 'Imóvel vinculado ao cliente.', () => this.imovelService.imovelVincularCliente(id, clienteId));
    }

    @ApiOperation({ summary: 'Atualiza o imóvel e o proprietário. Os clientes mudam pelas rotas de vínculo' })
    @ApiParam({ name: 'id', description: 'ID do imóvel' })
    @ApiBody({ type: IImovelParcial })
    @ApiResponse({ status: 200, description: 'Imóvel atualizado' })
    @ApiResponse({ status: 400, description: 'Proprietário pessoa física e empresa ao mesmo tempo' })
    @ApiResponse({ status: 404, description: 'Imóvel, tipo, meio de contato ou proprietário não encontrado' })
    @ApiResponse({ status: 409, description: 'CPF do proprietário já usado por outra pessoa' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Put(':id')
    async imovelAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IImovelParcial) {
        return responder(HttpStatus.OK, 'Imóvel atualizado.', () => this.imovelService.imovelAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desfaz o vínculo do imóvel com um cliente. O imóvel continua cadastrado' })
    @ApiParam({ name: 'id', description: 'ID do imóvel' })
    @ApiParam({ name: 'clienteId', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Vínculo desfeito' })
    @ApiResponse({ status: 404, description: 'O imóvel não está vinculado ao cliente' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'editar')
    @Delete(':id/clientes/:clienteId')
    async imovelDesvincularCliente(@Param('id', ParseIntPipe) id: number, @Param('clienteId', ParseIntPipe) clienteId: number) {
        return responder(HttpStatus.OK, 'Vínculo desfeito.', () => this.imovelService.imovelDesvincularCliente(id, clienteId));
    }

    @ApiOperation({ summary: 'Desativa um imóvel. Contratos e OS que apontam para ele não mudam' })
    @ApiParam({ name: 'id', description: 'ID do imóvel' })
    @ApiResponse({ status: 200, description: 'Imóvel desativado' })
    @ApiResponse({ status: 404, description: 'Imóvel não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    async imovelDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Imóvel desativado.', () => this.imovelService.imovelDeletar(id));
    }
}
