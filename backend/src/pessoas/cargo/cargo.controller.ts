import {
    Body,
    Controller,
    DefaultValuePipe,
    Delete,
    Get,
    HttpException,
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
import ResponseDTO from '../../utils/responseDTO.js';
import { CargoService, ICargo, ICargoParcial } from './cargo.service.js';

@ApiTags('Cargos')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('cargo')
export class CargoController {
    constructor(private readonly cargoService: CargoService) { }

    @ApiOperation({ summary: 'Busca os cargos ativos com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'nome', required: false, type: String, example: 'Coord' })
    @ApiResponse({ status: 200, description: 'Lista paginada de cargos com o checklist' })
    @RequerPermissao(ENTIDADE.CARGO, 'ver')
    @Get()
    async cargoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('nome') nome?: string,
    ) {
        return this.responder(HttpStatus.OK, 'Cargos encontrados.', async () => {
            const { cargos, total } = await this.cargoService.cargoBuscarTodos(pagina, tamanho, { nome });
            return new ResponseDTO(HttpStatus.OK, 'Cargos encontrados.', cargos, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista o catálogo de permissões usado no checklist de cargos' })
    @ApiResponse({ status: 200, description: 'Catálogo de permissões' })
    @RequerPermissao(ENTIDADE.CARGO, 'ver', 'criar', 'editar')
    @Get('permissoes')
    async cargoBuscarCatalogoPermissoes() {
        return this.responder(HttpStatus.OK, 'Catálogo de permissões.', () => this.cargoService.cargoBuscarCatalogoPermissoes());
    }

    @ApiOperation({ summary: 'Busca um cargo por ID' })
    @ApiParam({ name: 'id', description: 'ID do cargo' })
    @ApiResponse({ status: 200, description: 'Cargo encontrado' })
    @ApiResponse({ status: 404, description: 'Cargo não encontrado' })
    @RequerPermissao(ENTIDADE.CARGO, 'ver')
    @Get(':id')
    async cargoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return this.responder(HttpStatus.OK, 'Cargo encontrado.', () => this.cargoService.cargoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um cargo com o checklist de permissões' })
    @ApiBody({ type: ICargo })
    @ApiResponse({ status: 201, description: 'Cargo cadastrado' })
    @ApiResponse({ status: 404, description: 'Permissão não encontrada no catálogo' })
    @ApiResponse({ status: 409, description: 'Já existe um cargo com este nome' })
    @RequerPermissao(ENTIDADE.CARGO, 'criar')
    @Post()
    async cargoCadastrar(@Body() data: ICargo) {
        return this.responder(HttpStatus.CREATED, 'Cargo cadastrado.', () => this.cargoService.cargoCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza um cargo e o checklist. O cargo ADMIN é fixo' })
    @ApiParam({ name: 'id', description: 'ID do cargo' })
    @ApiBody({ type: ICargoParcial })
    @ApiResponse({ status: 200, description: 'Cargo atualizado' })
    @ApiResponse({ status: 404, description: 'Cargo ou permissão não encontrados' })
    @ApiResponse({ status: 409, description: 'Já existe um cargo com este nome' })
    @RequerPermissao(ENTIDADE.CARGO, 'editar')
    @Put(':id')
    async cargoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: ICargoParcial) {
        return this.responder(HttpStatus.OK, 'Cargo atualizado.', () => this.cargoService.cargoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um cargo sem usuários. O cargo ADMIN é fixo' })
    @ApiParam({ name: 'id', description: 'ID do cargo' })
    @ApiResponse({ status: 200, description: 'Cargo desativado' })
    @ApiResponse({ status: 404, description: 'Cargo não encontrado' })
    @ApiResponse({ status: 409, description: 'O cargo ainda tem usuários' })
    @RequerPermissao(ENTIDADE.CARGO, 'excluir')
    @Delete(':id')
    async cargoDeletar(@Param('id', ParseIntPipe) id: number) {
        return this.responder(HttpStatus.OK, 'Cargo desativado.', () => this.cargoService.cargoDeletar(id));
    }

    /** Monta a resposta em ResponseDTO, mantendo o status HTTP correto nos erros. */
    private async responder(status: number, mensagem: string, acao: () => Promise<unknown>) {
        try {
            const resultado = await acao();
            return resultado instanceof ResponseDTO ? resultado : new ResponseDTO(status, mensagem, resultado);
        } catch (erro) {
            const statusErro = erro instanceof HttpException ? erro.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
            const mensagemErro = erro instanceof Error ? erro.message : 'Erro inesperado';
            throw new HttpException(new ResponseDTO(statusErro, mensagemErro, null), statusErro);
        }
    }
}
