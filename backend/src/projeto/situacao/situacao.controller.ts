import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { ISituacao, ISituacaoParcial, SituacaoService } from './situacao.service.js';

/** A consulta é aberta a quem está logado: os formulários de OS listam as situações. */
@ApiTags('Situação')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('situacao')
export class SituacaoController {
    constructor(private readonly situacaoService: SituacaoService) { }

    @ApiOperation({ summary: 'Busca as situações ativas com a categoria, ordenadas pela categoria' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de situações' })
    @Get()
    async situacaoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
    ) {
        return responder(HttpStatus.OK, 'Situações encontradas.', async () => {
            const { situacoes, total } = await this.situacaoService.situacaoBuscarTodos(pagina, tamanho);
            return new ResponseDTO(HttpStatus.OK, 'Situações encontradas.', situacoes, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista as categorias fixas: A fazer, Em andamento, Em revisão, Concluída e Atrasada' })
    @ApiResponse({ status: 200, description: 'Categorias de situação' })
    @Get('categorias')
    async situacaoBuscarCategorias() {
        return responder(HttpStatus.OK, 'Categorias de situação.', () => this.situacaoService.situacaoBuscarCategorias());
    }

    @ApiOperation({ summary: 'Busca uma situação pelo ID' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiResponse({ status: 200, description: 'Situação encontrada' })
    @ApiResponse({ status: 404, description: 'Situação não encontrada' })
    @Get(':id')
    async situacaoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Situação encontrada.', () => this.situacaoService.situacaoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma situação. Uma situação desativada com o mesmo nome é reativada' })
    @ApiBody({ type: ISituacao })
    @ApiResponse({ status: 201, description: 'Situação cadastrada' })
    @ApiResponse({ status: 404, description: 'Categoria não encontrada' })
    @ApiResponse({ status: 409, description: 'Situação já cadastrada' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'criar')
    @Post()
    async situacaoCadastrar(@Body() data: ISituacao) {
        return responder(HttpStatus.CREATED, 'Situação cadastrada.', () => this.situacaoService.situacaoCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza uma situação, inclusive a categoria' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiBody({ type: ISituacaoParcial })
    @ApiResponse({ status: 200, description: 'Situação atualizada' })
    @ApiResponse({ status: 404, description: 'Situação ou categoria não encontrada' })
    @ApiResponse({ status: 409, description: 'Nome conflitante com outra situação' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'editar')
    @Put(':id')
    async situacaoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: ISituacaoParcial) {
        return responder(HttpStatus.OK, 'Situação atualizada.', () => this.situacaoService.situacaoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa uma situação' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiResponse({ status: 200, description: 'Situação desativada' })
    @ApiResponse({ status: 404, description: 'Situação não encontrada' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'excluir')
    @Delete(':id')
    async situacaoDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Situação desativada.', () => this.situacaoService.situacaoDeletar(id));
    }
}
