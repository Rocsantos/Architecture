import {
    Body,
    Controller,
    DefaultValuePipe,
    Delete,
    Get,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { IModeloBriefing, IModeloBriefingParcial, ModeloBriefingService } from './modeloBriefing.service.js';

/** A consulta é aberta a quem está logado: o briefing novo escolhe o modelo. Montar exige MODELO_BRIEFING (ADR 016). */
@ApiTags('Modelos de Briefing')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('modelo-briefing')
export class ModeloBriefingController {
    constructor(private readonly modeloBriefingService: ModeloBriefingService) { }

    @ApiOperation({ summary: 'Busca os modelos ativos com paginação, sem os campos' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'titulo', required: false, type: String, example: 'residencial' })
    @ApiQuery({ name: 'tipoServicoId', required: false, type: Number, example: 1 })
    @ApiResponse({ status: 200, description: 'Lista paginada de modelos' })
    @Get()
    async modeloBriefingBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('titulo') titulo?: string,
        @Query('tipoServicoId', new ParseIntPipe({ optional: true })) tipoServicoId?: number,
    ) {
        return responder(HttpStatus.OK, 'Modelos encontrados.', async () => {
            const { modelos, total } = await this.modeloBriefingService.modeloBriefingBuscarTodos(pagina, tamanho, { titulo, tipoServicoId });
            return new ResponseDTO(HttpStatus.OK, 'Modelos encontrados.', modelos, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista os tipos de campo do formulário' })
    @ApiResponse({ status: 200, description: 'Tipos de campo' })
    @Get('tipos-campo')
    async modeloBriefingBuscarTiposCampo() {
        return responder(HttpStatus.OK, 'Tipos de campo.', () => this.modeloBriefingService.modeloBriefingBuscarTiposCampo());
    }

    @ApiOperation({ summary: 'Busca um modelo por ID, com os campos em árvore' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiResponse({ status: 200, description: 'Modelo encontrado' })
    @ApiResponse({ status: 404, description: 'Modelo não encontrado' })
    @Get(':id')
    async modeloBriefingBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Modelo encontrado.', () => this.modeloBriefingService.modeloBriefingBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um modelo de briefing com os campos' })
    @ApiBody({ type: IModeloBriefing })
    @ApiResponse({ status: 201, description: 'Modelo cadastrado' })
    @ApiResponse({ status: 400, description: 'Estrutura do formulário inválida' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Título repetido' })
    @RequerPermissao(ENTIDADE.MODELO_BRIEFING, 'criar')
    @Post()
    async modeloBriefingCadastrar(@Body() data: IModeloBriefing) {
        return responder(HttpStatus.CREATED, 'Modelo cadastrado.', () => this.modeloBriefingService.modeloBriefingCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza um modelo. Com campos, o formulário inteiro é substituído; briefings já criados não mudam' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiBody({ type: IModeloBriefingParcial })
    @ApiResponse({ status: 200, description: 'Modelo atualizado' })
    @ApiResponse({ status: 400, description: 'Estrutura do formulário inválida' })
    @ApiResponse({ status: 404, description: 'Modelo ou tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Título repetido' })
    @RequerPermissao(ENTIDADE.MODELO_BRIEFING, 'editar')
    @Put(':id')
    async modeloBriefingAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IModeloBriefingParcial) {
        return responder(HttpStatus.OK, 'Modelo atualizado.', () => this.modeloBriefingService.modeloBriefingAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um modelo. Os briefings feitos com ele não mudam' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiResponse({ status: 200, description: 'Modelo desativado' })
    @ApiResponse({ status: 404, description: 'Modelo não encontrado' })
    @RequerPermissao(ENTIDADE.MODELO_BRIEFING, 'excluir')
    @Delete(':id')
    async modeloBriefingDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Modelo desativado.', () => this.modeloBriefingService.modeloBriefingDeletar(id));
    }
}
