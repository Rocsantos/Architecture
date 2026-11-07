import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { ClienteService, ICliente, IClienteParcial } from './cliente.service.js';

@ApiTags('Clientes')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('cliente')
export class ClienteController {
    constructor(private readonly clienteService: ClienteService) { }

    @ApiOperation({ summary: 'Busca todos os clientes com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de clientes' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    clienteBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.clienteService.clienteBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um cliente por ID' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente encontrado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    clienteBuscarPorId(@Param('id') id: string) {
        return this.clienteService.clienteBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Busca um cliente pelo CPF da Pessoa Física associada' })
    @ApiParam({ name: 'cpf', description: 'CPF do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente encontrado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get('cpf/:cpf')
    clienteBuscarPorCPF(@Param('cpf') cpf: string) {
        return this.clienteService.clienteBuscarPorCPF(cpf);
    }

    @ApiOperation({ summary: 'Cadastra um novo cliente' })
    @ApiBody({ type: ICliente })
    @ApiResponse({ status: 201, description: 'Cliente cadastrado com sucesso' })
    @ApiResponse({ status: 409, description: 'Conflito de dados (e-mail ou PF já vinculada)' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar')
    @Post()
    clienteCadastrar(@Body() data: ICliente) {
        return this.clienteService.clienteCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza um cliente existente' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiBody({ type: IClienteParcial })
    @ApiResponse({ status: 200, description: 'Cliente atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @ApiResponse({ status: 409, description: 'E-mail em uso por outro cliente' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'editar')
    @Put(':id')
    clienteAtualiza(@Param('id') id: string, @Body() data: IClienteParcial) {
        return this.clienteService.clienteAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) um cliente por ID' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente desativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    clienteDeletar(@Param('id') id: string) {
        return this.clienteService.clienteDeletar(Number(id));
    }
}
