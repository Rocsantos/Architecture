import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { EtapaService, IEtapa, IEtapaParcial, ILinhaDoTempo } from './etapa.service.js';

@ApiTags('Etapas e Linha do Tempo')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('etapa')
export class EtapaController {
    constructor(private readonly etapaService: EtapaService) { }

    @ApiOperation({ summary: 'Busca todas as etapas ativas com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de etapas' })
    @Get()
    etapaBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.etapaService.etapaBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca uma etapa por ID' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa encontrada' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @Get(':id')
    etapaBuscarPorId(@Param('id') id: string) {
        return this.etapaService.etapaBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Busca os marcos da linha do tempo vinculados a uma OS' })
    @ApiParam({ name: 'osId', description: 'ID da Ordem de Serviço' })
    @ApiResponse({ status: 200, description: 'Lista de marcos da linha do tempo' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get('os/:osId')
    etapaBuscarLinhaDoTempoPorOS(@Param('osId') osId: string) {
        return this.etapaService.etapaBuscarLinhaDoTempoPorOS(Number(osId));
    }

    @ApiOperation({ summary: 'Cadastra uma nova etapa para um tipo de serviço' })
    @ApiBody({ type: IEtapa })
    @ApiResponse({ status: 201, description: 'Etapa cadastrada com sucesso' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    etapaCadastrar(@Body() data: IEtapa) {
        return this.etapaService.etapaCadastrar(data);
    }

    @ApiOperation({ summary: 'Registra um marco na linha do tempo de uma OS' })
    @ApiBody({ type: ILinhaDoTempo })
    @ApiResponse({ status: 201, description: 'Marco da linha do tempo registrado com sucesso' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Post('linha-do-tempo')
    etapaCriarLinhaDoTempo(@Body() data: ILinhaDoTempo) {
        return this.etapaService.etapaCriarLinhaDoTempo(data);
    }

    @ApiOperation({ summary: 'Atualiza uma etapa existente' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiBody({ type: IEtapaParcial })
    @ApiResponse({ status: 200, description: 'Etapa atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    etapaAtualiza(@Param('id') id: string, @Body() data: IEtapaParcial) {
        return this.etapaService.etapaAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) uma etapa por ID' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa desativada com sucesso' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    etapaDeletar(@Param('id') id: string) {
        return this.etapaService.etapaDeletar(Number(id));
    }
}
