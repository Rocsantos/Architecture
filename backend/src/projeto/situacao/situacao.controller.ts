import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { SituacaoService, ISituacao, ISituacaoParcial } from './situacao.service.js';

@ApiTags('Situação')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('situacao')
export class SituacaoController {
    constructor(private readonly situacaoService: SituacaoService) { }

    @ApiOperation({ summary: 'Busca todas as situações ativas' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista de situações encontradas' })
    @Get()
    situacaoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.situacaoService.situacaoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca uma situação pelo ID' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiResponse({ status: 200, description: 'Situação encontrada' })
    @ApiResponse({ status: 404, description: 'Situação não encontrada' })
    @Get(':id')
    situacaoBuscarPorId(@Param('id') id: string) {
        return this.situacaoService.situacaoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra uma nova situação' })
    @ApiBody({ type: ISituacao })
    @ApiResponse({ status: 201, description: 'Situação cadastrada com sucesso' })
    @ApiResponse({ status: 409, description: 'Situação já cadastrada' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'criar')
    @Post()
    situacaoCadastrar(@Body() data: ISituacao) {
        return this.situacaoService.situacaoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza uma situação existente' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiBody({ type: ISituacaoParcial })
    @ApiResponse({ status: 200, description: 'Situação atualizada com sucesso' })
    @ApiResponse({ status: 404, description: 'Situação não encontrada' })
    @ApiResponse({ status: 409, description: 'Nome conflitante com outra situação' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'editar')
    @Put(':id')
    situacaoAtualiza(@Param('id') id: string, @Body() data: ISituacaoParcial) {
        return this.situacaoService.situacaoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) uma situação' })
    @ApiParam({ name: 'id', description: 'ID da situação' })
    @ApiResponse({ status: 200, description: 'Situação desativada com sucesso' })
    @ApiResponse({ status: 404, description: 'Situação não encontrada' })
    @RequerPermissao(ENTIDADE.SITUACAO, 'excluir')
    @Delete(':id')
    situacaoDeletar(@Param('id') id: string) {
        return this.situacaoService.situacaoDeletar(Number(id));
    }
}
