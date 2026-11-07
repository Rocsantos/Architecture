import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { OrdemDeServicoService, IOrdemDeServico, IOrdemDeServicoParcial } from './ordemDeServico.service.js';

@ApiTags('Ordens de Serviço')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('os')
export class OrdemDeServicoController {
    constructor(private readonly ordemDeServicoService: OrdemDeServicoService) { }

    @ApiOperation({ summary: 'Busca todas as ordens de serviço com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'clienteId', required: false, type: Number, description: 'Filtra as OS de um cliente' })
    @ApiQuery({ name: 'situacaoId', required: false, type: Number, description: 'Filtra as OS de uma situação' })
    @ApiResponse({ status: 200, description: 'Lista paginada de ordens de serviço, ordenada pelo prazo' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get()
    ordemDeServicoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
        @Query('clienteId') clienteId?: string,
        @Query('situacaoId') situacaoId?: string,
    ) {
        return this.ordemDeServicoService.ordemDeServicoBuscarTodos(Number(pagina), Number(tamanho), {
            clienteId: clienteId ? Number(clienteId) : undefined,
            situacaoId: situacaoId ? Number(situacaoId) : undefined,
        });
    }

    @ApiOperation({ summary: 'Busca uma ordem de serviço por ID' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiResponse({ status: 200, description: 'Ordem de serviço encontrada' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço não encontrada' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get(':id')
    ordemDeServicoBuscarPorId(@Param('id') id: string) {
        return this.ordemDeServicoService.ordemDeServicoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra uma nova ordem de serviço' })
    @ApiBody({ type: IOrdemDeServico })
    @ApiResponse({ status: 201, description: 'Ordem de serviço e seus serviços cadastrados com sucesso' })
    @ApiResponse({ status: 400, description: 'Campos obrigatórios não informados' })
    @ApiResponse({ status: 404, description: 'Cliente, imóvel, usuário, situação ou tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Imóvel de outro cliente ou tipo de serviço repetido' })
    @RequerPermissao(ENTIDADE.OS, 'criar')
    @Post()
    ordemDeServicoCadastrar(@Body() data: IOrdemDeServico) {
        return this.ordemDeServicoService.ordemDeServicoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza uma ordem de serviço existente' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiBody({ type: IOrdemDeServicoParcial })
    @ApiResponse({ status: 200, description: 'Ordem de serviço atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço ou vínculo não encontrado' })
    @ApiResponse({ status: 409, description: 'Imóvel de outro cliente ou tipo de serviço repetido' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Put(':id')
    ordemDeServicoAtualiza(@Param('id') id: string, @Body() data: IOrdemDeServicoParcial) {
        return this.ordemDeServicoService.ordemDeServicoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) uma ordem de serviço por ID' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiResponse({ status: 200, description: 'Ordem de serviço desativada com sucesso' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço não encontrada' })
    @RequerPermissao(ENTIDADE.OS, 'excluir')
    @Delete(':id')
    ordemDeServicoDeletar(@Param('id') id: string) {
        return this.ordemDeServicoService.ordemDeServicoDeletar(Number(id));
    }
}
