import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { TipoServicoService, ITipoServico, ITipoServicoParcial } from './tipoServico.service.js';

@ApiTags('Tipos de Serviço')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('tipo-servico')
export class TipoServicoController {
    constructor(private readonly tipoServicoService: TipoServicoService) { }

    @ApiOperation({ summary: 'Busca todos os tipos de serviço com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de tipos de serviço' })
    @Get()
    tipoServicoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.tipoServicoService.tipoServicoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um tipo de serviço por ID com seus associados' })
    @ApiParam({ name: 'id', description: 'ID do tipo de serviço' })
    @ApiResponse({ status: 200, description: 'Tipo de serviço encontrado' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @Get(':id')
    tipoServicoBuscarPorId(@Param('id') id: string) {
        return this.tipoServicoService.tipoServicoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra um novo tipo de serviço' })
    @ApiBody({ type: ITipoServico })
    @ApiResponse({ status: 201, description: 'Tipo de serviço criado com sucesso' })
    @ApiResponse({ status: 409, description: 'Tipo de serviço já existente' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    tipoServicoCadastrar(@Body() data: ITipoServico) {
        return this.tipoServicoService.tipoServicoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza um tipo de serviço existente' })
    @ApiParam({ name: 'id', description: 'ID do tipo de serviço' })
    @ApiBody({ type: ITipoServicoParcial })
    @ApiResponse({ status: 200, description: 'Tipo de serviço atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Título já existente em outro registro' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    tipoServicoAtualiza(@Param('id') id: string, @Body() data: ITipoServicoParcial) {
        return this.tipoServicoService.tipoServicoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) um tipo de serviço por ID' })
    @ApiParam({ name: 'id', description: 'ID do tipo de serviço' })
    @ApiResponse({ status: 200, description: 'Tipo de serviço desativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    tipoServicoDeletar(@Param('id') id: string) {
        return this.tipoServicoService.tipoServicoDeletar(Number(id));
    }
}
