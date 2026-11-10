import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { ITag, ITagParcial, TagService } from './tag.service.js';

/** A consulta é aberta a quem está logado: a ficha da OS e os filtros das visões listam as tags. */
@ApiTags('Tags')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('tag')
export class TagController {
    constructor(private readonly tagService: TagService) { }

    @ApiOperation({ summary: 'Busca as tags ativas com paginação, pelo nome' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'nome', required: false, type: String, description: 'Parte do nome' })
    @ApiResponse({ status: 200, description: 'Lista paginada de tags' })
    @Get()
    async tagBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('nome') nome?: string,
    ) {
        return responder(HttpStatus.OK, 'Tags encontradas.', async () => {
            const { tags, total } = await this.tagService.tagBuscarTodos(pagina, tamanho, { nome });
            return new ResponseDTO(HttpStatus.OK, 'Tags encontradas.', tags, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca uma tag pelo ID' })
    @ApiParam({ name: 'id', description: 'ID da tag' })
    @ApiResponse({ status: 200, description: 'Tag encontrada' })
    @ApiResponse({ status: 404, description: 'Tag não encontrada' })
    @Get(':id')
    async tagBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Tag encontrada.', () => this.tagService.tagBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma tag. Uma tag desativada com o mesmo nome é reativada' })
    @ApiBody({ type: ITag })
    @ApiResponse({ status: 201, description: 'Tag cadastrada' })
    @ApiResponse({ status: 403, description: 'Cargo sem Criar em Tags' })
    @ApiResponse({ status: 409, description: 'Tag já cadastrada' })
    @RequerPermissao(ENTIDADE.TAG, 'criar')
    @Post()
    async tagCadastrar(@Body() data: ITag) {
        return responder(HttpStatus.CREATED, 'Tag cadastrada.', () => this.tagService.tagCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza o nome, a cor ou a situação ativa de uma tag' })
    @ApiParam({ name: 'id', description: 'ID da tag' })
    @ApiBody({ type: ITagParcial })
    @ApiResponse({ status: 200, description: 'Tag atualizada' })
    @ApiResponse({ status: 403, description: 'Cargo sem Editar em Tags' })
    @ApiResponse({ status: 404, description: 'Tag não encontrada' })
    @ApiResponse({ status: 409, description: 'Nome igual ao de outra tag' })
    @RequerPermissao(ENTIDADE.TAG, 'editar')
    @Put(':id')
    async tagAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: ITagParcial) {
        return responder(HttpStatus.OK, 'Tag atualizada.', () => this.tagService.tagAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa uma tag. Ela some das OS e volta se for reativada' })
    @ApiParam({ name: 'id', description: 'ID da tag' })
    @ApiResponse({ status: 200, description: 'Tag desativada' })
    @ApiResponse({ status: 403, description: 'Cargo sem Excluir em Tags' })
    @ApiResponse({ status: 404, description: 'Tag não encontrada' })
    @RequerPermissao(ENTIDADE.TAG, 'excluir')
    @Delete(':id')
    async tagDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Tag desativada.', () => this.tagService.tagDeletar(id));
    }
}
