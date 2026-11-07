import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { ServicoService, IServico, IServicoParcial } from './servico.service.js';

@ApiTags('Serviços Vinculados')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('servico')
export class ServicoController {
    constructor(private readonly servicoService: ServicoService) { }

    @ApiOperation({ summary: 'Busca todos os serviços vinculados com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de serviços vinculados' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get()
    servicoBuscarTodos(
        @Query('pagina') pagina: string = '1',
        @Query('tamanho') tamanho: string = '10',
    ) {
        return this.servicoService.servicoBuscarTodos(Number(pagina), Number(tamanho));
    }

    @ApiOperation({ summary: 'Busca um serviço vinculado por ID' })
    @ApiParam({ name: 'id', description: 'ID do serviço' })
    @ApiResponse({ status: 200, description: 'Serviço encontrado' })
    @ApiResponse({ status: 404, description: 'Serviço não encontrado' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get(':id')
    servicoBuscarPorId(@Param('id') id: string) {
        return this.servicoService.servicoBuscarPorId(Number(id));
    }

    @ApiOperation({ summary: 'Cadastra um novo serviço vinculado a uma OS' })
    @ApiBody({ type: IServico })
    @ApiResponse({ status: 201, description: 'Serviço vinculado cadastrado com sucesso' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Post()
    servicoCadastrar(@Body() data: IServico) {
        return this.servicoService.servicoCadastrar(data);
    }

    @ApiOperation({ summary: 'Atualiza um serviço vinculado' })
    @ApiParam({ name: 'id', description: 'ID do serviço' })
    @ApiBody({ type: IServicoParcial })
    @ApiResponse({ status: 200, description: 'Serviço atualizado com sucesso' })
    @ApiResponse({ status: 404, description: 'Serviço não encontrado' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Put(':id')
    servicoAtualiza(@Param('id') id: string, @Body() data: IServicoParcial) {
        return this.servicoService.servicoAtualiza(Number(id), data);
    }

    @ApiOperation({ summary: 'Deleta (desativa) um serviço vinculado' })
    @ApiParam({ name: 'id', description: 'ID do serviço' })
    @ApiResponse({ status: 200, description: 'Serviço desativado com sucesso' })
    @ApiResponse({ status: 404, description: 'Serviço não encontrado' })
    @RequerPermissao(ENTIDADE.OS, 'excluir')
    @Delete(':id')
    servicoDeletar(@Param('id') id: string) {
        return this.servicoService.servicoDeletar(Number(id));
    }
}
