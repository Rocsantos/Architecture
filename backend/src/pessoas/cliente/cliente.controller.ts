import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { ClienteService, ICliente, IClienteParcial } from './cliente.service.js';

@ApiTags('Clientes')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
@UseGuards(JwtAuthGuard)
@Controller('cliente')
export class ClienteController {
    constructor(private readonly clienteService: ClienteService) { }

    @ApiOperation({ summary: 'Busca os clientes ativos com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de clientes' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    async clienteBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
    ) {
        return responder(HttpStatus.OK, 'Clientes encontrados.', async () => {
            const { clientes, total } = await this.clienteService.clienteBuscarTodos(pagina, tamanho);
            return new ResponseDTO(HttpStatus.OK, 'Clientes encontrados.', clientes, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca um cliente pelo CPF da pessoa física' })
    @ApiParam({ name: 'cpf', description: 'CPF do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente encontrado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get('cpf/:cpf')
    async clienteBuscarPorCPF(@Param('cpf') cpf: string) {
        return responder(HttpStatus.OK, 'Cliente encontrado.', () => this.clienteService.clienteBuscarPorCPF(cpf));
    }

    @ApiOperation({ summary: 'Busca um cliente por ID, com pessoa física, empresas, imóveis e documentos' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente encontrado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    async clienteBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Cliente encontrado.', () => this.clienteService.clienteBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um cliente pessoa física ou só pessoa jurídica. Com `leadId`, converte o lead' })
    @ApiBody({ type: ICliente })
    @ApiResponse({ status: 201, description: 'Cliente cadastrado' })
    @ApiResponse({ status: 400, description: 'Sem e-mail e sem celular, ou sem pessoa física e sem empresa' })
    @ApiResponse({ status: 404, description: 'Lead, empresa ou representante não encontrado' })
    @ApiResponse({ status: 409, description: 'E-mail, CPF ou CNPJ já em uso, ou lead já convertido' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar')
    @Post()
    async clienteCadastrar(@Body() data: ICliente) {
        return responder(HttpStatus.CREATED, 'Cliente cadastrado.', () => this.clienteService.clienteCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza o cliente, a pessoa física e as empresas. A lista de empresas substitui os vínculos' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiBody({ type: IClienteParcial })
    @ApiResponse({ status: 200, description: 'Cliente atualizado' })
    @ApiResponse({ status: 400, description: 'Sem e-mail e sem celular, ou sem pessoa física e sem empresa' })
    @ApiResponse({ status: 404, description: 'Cliente, empresa ou representante não encontrado' })
    @ApiResponse({ status: 409, description: 'E-mail, CPF ou CNPJ em uso por outro cadastro' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'editar')
    @Put(':id')
    async clienteAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IClienteParcial) {
        return responder(HttpStatus.OK, 'Cliente atualizado.', () => this.clienteService.clienteAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um cliente' })
    @ApiParam({ name: 'id', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Cliente desativado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    async clienteDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Cliente desativado.', () => this.clienteService.clienteDeletar(id));
    }
}
