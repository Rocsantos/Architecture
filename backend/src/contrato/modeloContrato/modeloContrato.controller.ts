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
import { IModeloContrato, IModeloContratoParcial, ModeloContratoService } from './modeloContrato.service.js';

/** A consulta é aberta a quem está logado: o formulário de contrato lista os modelos. */
@ApiTags('Modelos de Contrato')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('modelo-contrato')
export class ModeloContratoController {
    constructor(private readonly modeloContratoService: ModeloContratoService) { }

    @ApiOperation({ summary: 'Busca os modelos ativos com paginação, sem o texto' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'tipoServicoId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'titulo', required: false, type: String, example: 'residencial' })
    @ApiResponse({ status: 200, description: 'Lista paginada de modelos' })
    @Get()
    async modeloContratoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('tipoServicoId', new ParseIntPipe({ optional: true })) tipoServicoId?: number,
        @Query('titulo') titulo?: string,
    ) {
        return responder(HttpStatus.OK, 'Modelos encontrados.', async () => {
            const { modelos, total } = await this.modeloContratoService.modeloContratoBuscarTodos(pagina, tamanho, { tipoServicoId, titulo });
            return new ResponseDTO(HttpStatus.OK, 'Modelos encontrados.', modelos, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista os campos de mesclagem aceitos no texto, como {{cliente.nome}}' })
    @ApiResponse({ status: 200, description: 'Campos de mesclagem' })
    @Get('campos')
    async modeloContratoBuscarCampos() {
        return responder(HttpStatus.OK, 'Campos de mesclagem.', async () => this.modeloContratoService.modeloContratoBuscarCampos());
    }

    @ApiOperation({ summary: 'Busca um modelo por ID, com o texto' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiResponse({ status: 200, description: 'Modelo encontrado' })
    @ApiResponse({ status: 404, description: 'Modelo não encontrado' })
    @Get(':id')
    async modeloContratoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Modelo encontrado.', () => this.modeloContratoService.modeloContratoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um modelo de contrato' })
    @ApiBody({ type: IModeloContrato })
    @ApiResponse({ status: 201, description: 'Modelo cadastrado' })
    @ApiResponse({ status: 400, description: 'Campo de mesclagem desconhecido' })
    @ApiResponse({ status: 404, description: 'Tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.MODELO_CONTRATO, 'criar')
    @Post()
    async modeloContratoCadastrar(@Body() data: IModeloContrato) {
        return responder(HttpStatus.CREATED, 'Modelo cadastrado.', () => this.modeloContratoService.modeloContratoCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza um modelo. Contratos e versões já gerados não mudam' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiBody({ type: IModeloContratoParcial })
    @ApiResponse({ status: 200, description: 'Modelo atualizado' })
    @ApiResponse({ status: 400, description: 'Campo de mesclagem desconhecido' })
    @ApiResponse({ status: 404, description: 'Modelo ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.MODELO_CONTRATO, 'editar')
    @Put(':id')
    async modeloContratoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IModeloContratoParcial) {
        return responder(HttpStatus.OK, 'Modelo atualizado.', () => this.modeloContratoService.modeloContratoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um modelo. Contratos que já o usam continuam ligados a ele' })
    @ApiParam({ name: 'id', description: 'ID do modelo' })
    @ApiResponse({ status: 200, description: 'Modelo desativado' })
    @ApiResponse({ status: 404, description: 'Modelo não encontrado' })
    @RequerPermissao(ENTIDADE.MODELO_CONTRATO, 'excluir')
    @Delete(':id')
    async modeloContratoDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Modelo desativado.', () => this.modeloContratoService.modeloContratoDeletar(id));
    }
}
