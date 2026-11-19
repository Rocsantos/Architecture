import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { FaseService, IFase, IFaseParcial } from './fase.service.js';

/** Catálogo das colunas do fluxograma. A consulta é aberta a quem está logado, como a dos tipos de serviço. */
@ApiTags('Fases')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('fase')
export class FaseController {
    constructor(private readonly faseService: FaseService) { }

    @ApiOperation({ summary: 'Busca as fases ativas na ordem das colunas, com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'nome', required: false, type: String, description: 'Parte do nome' })
    @ApiResponse({ status: 200, description: 'Lista paginada de fases' })
    @Get()
    async faseBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('nome') nome?: string,
    ) {
        return responder(HttpStatus.OK, 'Fases encontradas.', async () => {
            const { fases, total } = await this.faseService.faseBuscarTodos(pagina, tamanho, { nome });
            return new ResponseDTO(HttpStatus.OK, 'Fases encontradas.', fases, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca uma fase pelo ID' })
    @ApiParam({ name: 'id', description: 'ID da fase' })
    @ApiResponse({ status: 200, description: 'Fase encontrada' })
    @ApiResponse({ status: 404, description: 'Fase não encontrada' })
    @Get(':id')
    async faseBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Fase encontrada.', () => this.faseService.faseBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma fase. O nome de uma fase desativada a reativa' })
    @ApiBody({ type: IFase })
    @ApiResponse({ status: 201, description: 'Fase cadastrada' })
    @ApiResponse({ status: 409, description: 'Já existe uma fase ativa com o nome' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'criar')
    @Post()
    async faseCadastrar(@Body() data: IFase) {
        return responder(HttpStatus.CREATED, 'Fase cadastrada.', () => this.faseService.faseCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza o nome ou a ordem da coluna' })
    @ApiParam({ name: 'id', description: 'ID da fase' })
    @ApiBody({ type: IFaseParcial })
    @ApiResponse({ status: 200, description: 'Fase atualizada' })
    @ApiResponse({ status: 404, description: 'Fase não encontrada' })
    @ApiResponse({ status: 409, description: 'Já existe uma fase com o nome' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'editar')
    @Put(':id')
    async faseAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IFaseParcial) {
        return responder(HttpStatus.OK, 'Fase atualizada.', () => this.faseService.faseAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa uma fase. O que já está nela continua na coluna' })
    @ApiParam({ name: 'id', description: 'ID da fase' })
    @ApiResponse({ status: 200, description: 'Fase desativada' })
    @ApiResponse({ status: 404, description: 'Fase não encontrada' })
    @RequerPermissao(ENTIDADE.TIPO_SERVICO, 'excluir')
    @Delete(':id')
    async faseDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Fase desativada.', () => this.faseService.faseDeletar(id));
    }
}
