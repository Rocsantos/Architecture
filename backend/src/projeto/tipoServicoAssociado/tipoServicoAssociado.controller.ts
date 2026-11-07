import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { TipoServicoAssociadoService, ITipoServicoAssociado, ITipoServicoAssociadoParcial } from './tipoServicoAssociado.service.js';

@ApiTags('Tipos de Serviço Associados')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('tipo-servico-associado')
export class TipoServicoAssociadoController {
    constructor(private readonly tipoServicoAssociadoService: TipoServicoAssociadoService) { }

    @ApiOperation({ summary: 'Busca todas as associações entre serviços com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista de associações encontradas' })
    @Get()
    tipoServicoAssociadoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.tipoServicoAssociadoService.tipoServicoAssociadoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca uma associação por ID' })
    @ApiParam({ name: 'id', description: 'ID da associação' })
    @ApiResponse({ status: 200, description: 'Associação encontrada' })
    @ApiResponse({ status: 404, description: 'Associação não encontrada' })
    @Get(':id')
    tipoServicoAssociadoBuscarPorId(@Param('id') id: string) {
        return this.tipoServicoAssociadoService.tipoServicoAssociadoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra uma nova associação entre serviços' })
    @ApiBody({ type: ITipoServicoAssociado })
    @ApiResponse({ status: 201, description: 'Associação criada com sucesso' })
    @ApiResponse({ status: 409, description: 'Associação já existente' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    tipoServicoAssociadoCadastrar(@Body() data: ITipoServicoAssociado) {
        return this.tipoServicoAssociadoService.tipoServicoAssociadoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza uma associação existente' })
    @ApiParam({ name: 'id', description: 'ID da associação' })
    @ApiBody({ type: ITipoServicoAssociadoParcial })
    @ApiResponse({ status: 200, description: 'Associação atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Associação não encontrada' })
    @ApiResponse({ status: 409, description: 'Combinação já existente' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    tipoServicoAssociadoAtualiza(@Param('id') id: string, @Body() data: ITipoServicoAssociadoParcial) {
        return this.tipoServicoAssociadoService.tipoServicoAssociadoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta uma associação por ID' })
    @ApiParam({ name: 'id', description: 'ID da associação' })
    @ApiResponse({ status: 200, description: 'Associação deletada com sucesso' })
    @ApiResponse({ status: 404, description: 'Associação não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    tipoServicoAssociadoDeletar(@Param('id') id: string) {
        return this.tipoServicoAssociadoService.tipoServicoAssociadoDeletar(Number(id));
    }
}
