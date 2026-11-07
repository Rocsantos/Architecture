import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { DocumentoService, IDocumento, IDocumentoParcial } from './documento.service.js';

@ApiTags('Documentos')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('documento')
export class DocumentoController {
    constructor(private readonly documentoService: DocumentoService) { }

    @ApiOperation({ summary: 'Busca todos os documentos com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de documentos' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'ver')
    @Get()
    documentoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.documentoService.documentoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca todos os documentos de um cliente pelo ID do cliente' })
    @ApiParam({ name: 'clienteId', description: 'ID do cliente' })
    @ApiResponse({ status: 200, description: 'Documentos do cliente' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'ver')
    @Get('cliente/:clienteId')
    documentoBuscarPorCliente(@Param('clienteId') clienteId: string) {
        return this.documentoService.documentoBuscarPorCliente(Number(clienteId));
    }

    @ApiOperation({ summary: 'Busca um documento por ID' })
    @ApiParam({ name: 'id', description: 'ID do documento' })
    @ApiResponse({ status: 200, description: 'Documento encontrado' })
    @ApiResponse({ status: 404, description: 'Documento não encontrado' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'ver')
    @Get(':id')
    documentoBuscarPorId(@Param('id') id: string) {
        return this.documentoService.documentoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Registra um documento. O arquivo físico já foi salvo na rede via Tauri antes desta chamada.' })
    @ApiBody({ type: IDocumento })
    @ApiResponse({ status: 201, description: 'Documento registrado com sucesso' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'criar')
    @Post()
    documentoCadastrar(@Body() data: IDocumento) {
        return this.documentoService.documentoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza metadados de um documento existente' })
    @ApiParam({ name: 'id', description: 'ID do documento' })
    @ApiBody({ type: IDocumentoParcial })
    @ApiResponse({ status: 200, description: 'Documento atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Documento não encontrado' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'editar')
    @Put(':id')
    documentoAtualiza(@Param('id') id: string, @Body() data: IDocumentoParcial) {
        return this.documentoService.documentoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta um documento e seus vínculos por ID' })
    @ApiParam({ name: 'id', description: 'ID do documento' })
    @ApiResponse({ status: 200, description: 'Documento deletado com sucesso' })
    @ApiResponse({ status: 404, description: 'Documento não encontrado' })
    @RequerPermissao(ENTIDADE.DOCUMENTO, 'excluir')
    @Delete(':id')
    documentoDeletar(@Param('id') id: string) {
        return this.documentoService.documentoDeletar(Number(id));
    }
}
