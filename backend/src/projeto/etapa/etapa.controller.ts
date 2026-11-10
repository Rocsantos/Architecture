import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { EtapaService, IEtapa, IEtapaOrdem, IEtapaParcial, ILinhaDoTempo } from './etapa.service.js';

/** A consulta do catálogo de etapas é aberta a quem está logado. A escrita pertence a TIPO_SERVICO. */
@ApiTags('Etapas e Linha do Tempo')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('etapa')
export class EtapaController {
    constructor(private readonly etapaService: EtapaService) { }

    @ApiOperation({ summary: 'Busca as etapas ativas na ordem do checklist, com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'tipoServicoId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'titulo', required: false, type: String, example: 'estudo' })
    @ApiResponse({ status: 200, description: 'Lista paginada de etapas' })
    @Get()
    async etapaBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('tipoServicoId', new ParseIntPipe({ optional: true })) tipoServicoId?: number,
        @Query('titulo') titulo?: string,
    ) {
        return responder(HttpStatus.OK, 'Etapas encontradas.', async () => {
            const { etapas, total } = await this.etapaService.etapaBuscarTodos(pagina, tamanho, { tipoServicoId, titulo });
            return new ResponseDTO(HttpStatus.OK, 'Etapas encontradas.', etapas, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca os itens do checklist de uma OS, na ordem das etapas' })
    @ApiParam({ name: 'osId', description: 'ID da Ordem de Serviço' })
    @ApiResponse({ status: 200, description: 'Itens do checklist' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get('os/:osId')
    async etapaBuscarLinhaDoTempoPorOS(@Param('osId', ParseIntPipe) osId: number) {
        return responder(HttpStatus.OK, 'Checklist da OS.', () => this.etapaService.etapaBuscarLinhaDoTempoPorOS(osId));
    }

    @ApiOperation({ summary: 'Busca uma etapa por ID' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa encontrada' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @Get(':id')
    async etapaBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Etapa encontrada.', () => this.etapaService.etapaBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma etapa no fim do checklist do tipo de serviço' })
    @ApiBody({ type: IEtapa })
    @ApiResponse({ status: 201, description: 'Etapa cadastrada' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    async etapaCadastrar(@Body() data: IEtapa) {
        return responder(HttpStatus.CREATED, 'Etapa cadastrada.', () => this.etapaService.etapaCadastrar(data));
    }

    @ApiOperation({ summary: 'Registra um item no checklist de uma OS. O checklist já nasce das etapas do tipo de serviço' })
    @ApiBody({ type: ILinhaDoTempo })
    @ApiResponse({ status: 201, description: 'Item registrado' })
    @ApiResponse({ status: 409, description: 'A etapa já está no checklist da OS' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Post('linha-do-tempo')
    async etapaCriarLinhaDoTempo(@Body() data: ILinhaDoTempo) {
        return responder(HttpStatus.CREATED, 'Item registrado.', () => this.etapaService.etapaCriarLinhaDoTempo(data));
    }

    @ApiOperation({ summary: 'Regrava a ordem das etapas de um tipo de serviço' })
    @ApiBody({ type: IEtapaOrdem })
    @ApiResponse({ status: 200, description: 'Etapas na ordem nova' })
    @ApiResponse({ status: 400, description: 'A lista não tem todas as etapas ativas do tipo' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put('ordenar')
    async etapaOrdenar(@Body() data: IEtapaOrdem) {
        return responder(HttpStatus.OK, 'Ordem das etapas atualizada.', () => this.etapaService.etapaOrdenar(data));
    }

    @ApiOperation({ summary: 'Atualiza uma etapa. Trocar o tipo de serviço leva a etapa ao fim do checklist do tipo novo' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiBody({ type: IEtapaParcial })
    @ApiResponse({ status: 200, description: 'Etapa atualizada' })
    @ApiResponse({ status: 404, description: 'Etapa ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    async etapaAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IEtapaParcial) {
        return responder(HttpStatus.OK, 'Etapa atualizada.', () => this.etapaService.etapaAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa uma etapa. Itens já criados nos checklists continuam' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa desativada' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    async etapaDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Etapa desativada.', () => this.etapaService.etapaDeletar(id));
    }
}
