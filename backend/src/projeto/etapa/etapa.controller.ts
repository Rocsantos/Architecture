import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseBoolPipe, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { IFluxo } from '../fase/fluxo.js';
import { EtapaService, IEtapa, IEtapaParcial } from './etapa.service.js';

/** Etapas são os cards do template de cada tipo de serviço (ADR 013). A consulta é aberta a quem está logado. */
@ApiTags('Etapas e Templates')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('etapa')
export class EtapaController {
    constructor(private readonly etapaService: EtapaService) { }

    @ApiOperation({ summary: 'Busca as etapas ativas por tipo, na ordem das fases e dos cards, com paginação' })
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

    @ApiOperation({ summary: 'Template do tipo de serviço: fases (colunas), etapas (cards) e setas' })
    @ApiQuery({ name: 'tipoServicoId', required: true, type: Number, example: 1 })
    @ApiQuery({ name: 'comAssociados', required: false, type: Boolean, description: 'Inclui as etapas dos tipos filhos', example: true })
    @ApiResponse({ status: 200, description: 'Template do tipo' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @Get('fluxo')
    async etapaBuscarFluxo(
        @Query('tipoServicoId', ParseIntPipe) tipoServicoId: number,
        @Query('comAssociados', new DefaultValuePipe(false), ParseBoolPipe) comAssociados: boolean,
    ) {
        return responder(HttpStatus.OK, 'Template encontrado.', () => this.etapaService.etapaBuscarFluxo(tipoServicoId, comAssociados));
    }

    @ApiOperation({ summary: 'Grava o template montado no editor: fase e posição das etapas e as setas entre elas' })
    @ApiBody({ type: IFluxo })
    @ApiResponse({ status: 200, description: 'Template gravado' })
    @ApiResponse({ status: 400, description: 'Card repetido, seta inválida ou fase inativa' })
    @ApiResponse({ status: 404, description: 'Etapa inexistente ou desativada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put('fluxo')
    async etapaSalvarFluxo(@Body() data: IFluxo) {
        return responder(HttpStatus.OK, 'Template gravado.', () => this.etapaService.etapaSalvarFluxo(data));
    }

    @ApiOperation({ summary: 'Busca uma etapa por ID' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa encontrada' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @Get(':id')
    async etapaBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Etapa encontrada.', () => this.etapaService.etapaBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma etapa no fim da coluna da fase' })
    @ApiBody({ type: IEtapa })
    @ApiResponse({ status: 201, description: 'Etapa cadastrada' })
    @ApiResponse({ status: 400, description: 'Fase inexistente ou inativa' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    async etapaCadastrar(@Body() data: IEtapa) {
        return responder(HttpStatus.CREATED, 'Etapa cadastrada.', () => this.etapaService.etapaCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza uma etapa. Trocar a fase leva a etapa ao fim da coluna nova' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiBody({ type: IEtapaParcial })
    @ApiResponse({ status: 200, description: 'Etapa atualizada' })
    @ApiResponse({ status: 404, description: 'Etapa ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    async etapaAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IEtapaParcial) {
        return responder(HttpStatus.OK, 'Etapa atualizada.', () => this.etapaService.etapaAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa uma etapa e tira as setas dela. Linhas do tempo já copiadas para projetos continuam' })
    @ApiParam({ name: 'id', description: 'ID da etapa' })
    @ApiResponse({ status: 200, description: 'Etapa desativada' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    async etapaDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Etapa desativada.', () => this.etapaService.etapaDeletar(id));
    }
}
