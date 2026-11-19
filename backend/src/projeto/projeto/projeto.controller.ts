import {
    Body,
    Controller,
    DefaultValuePipe,
    Delete,
    Get,
    HttpStatus,
    Param,
    ParseIntPipe,
    ParseUUIDPipe,
    Put,
    Query,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { IProjetoParcial, ProjetoService } from './projeto.service.js';

@ApiTags('Projetos')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('projeto')
export class ProjetoController {
    constructor(private readonly projetoService: ProjetoService) { }

    @ApiOperation({ summary: 'Busca os projetos ativos com paginação, do mais novo para o mais antigo' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'clienteId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'titulo', required: false, type: String, example: 'reforma' })
    @ApiQuery({ name: 'usuarioId', required: false, type: String, description: 'Responsável ou revisor de alguma OS do projeto' })
    @ApiQuery({ name: 'tipoServicoId', required: false, type: Number, example: 1 })
    @ApiResponse({ status: 200, description: 'Lista paginada de projetos' })
    @RequerPermissao(ENTIDADE.PROJETO, 'ver')
    @Get()
    async projetoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
        @Query('titulo') titulo?: string,
        @Query('usuarioId', new ParseUUIDPipe({ optional: true })) usuarioId?: string,
        @Query('tipoServicoId', new ParseIntPipe({ optional: true })) tipoServicoId?: number,
    ) {
        return responder(HttpStatus.OK, 'Projetos encontrados.', async () => {
            const { projetos, total } = await this.projetoService.projetoBuscarTodos(pagina, tamanho, { clienteId, titulo, usuarioId, tipoServicoId });
            return new ResponseDTO(HttpStatus.OK, 'Projetos encontrados.', projetos, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca um projeto com o contrato e as OS ativas' })
    @ApiParam({ name: 'id', description: 'ID do projeto' })
    @ApiResponse({ status: 200, description: 'Projeto encontrado' })
    @ApiResponse({ status: 404, description: 'Projeto não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'ver')
    @Get(':id')
    async projetoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Projeto encontrado.', () => this.projetoService.projetoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Atualiza título e observação do projeto' })
    @ApiParam({ name: 'id', description: 'ID do projeto' })
    @ApiBody({ type: IProjetoParcial })
    @ApiResponse({ status: 200, description: 'Projeto atualizado' })
    @ApiResponse({ status: 404, description: 'Projeto não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Put(':id')
    async projetoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IProjetoParcial) {
        return responder(HttpStatus.OK, 'Projeto atualizado.', () => this.projetoService.projetoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um projeto sem OS ativas' })
    @ApiParam({ name: 'id', description: 'ID do projeto' })
    @ApiResponse({ status: 200, description: 'Projeto desativado' })
    @ApiResponse({ status: 404, description: 'Projeto não encontrado' })
    @ApiResponse({ status: 409, description: 'O projeto ainda tem OS ativas' })
    @RequerPermissao(ENTIDADE.PROJETO, 'excluir')
    @Delete(':id')
    async projetoDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Projeto desativado.', () => this.projetoService.projetoDeletar(id));
    }
}
