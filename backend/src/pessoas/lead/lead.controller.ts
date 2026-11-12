import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { ParseDataPipe } from '../../utils/consulta.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { ILead, ILeadParcial, LeadService } from './lead.service.js';

@ApiTags('Leads')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('lead')
export class LeadController {
    constructor(private readonly leadService: LeadService) { }

    @ApiOperation({ summary: 'Busca os leads que ainda não viraram cliente, do mais tempo sem contato para o mais recente' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'busca', required: false, type: String, description: 'Nome, e-mail ou celular', example: 'carla' })
    @ApiQuery({ name: 'meioContatoId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'criadoDe', required: false, type: String, description: 'AAAA-MM-DD', example: '2026-11-01' })
    @ApiQuery({ name: 'criadoAte', required: false, type: String, description: 'AAAA-MM-DD', example: '2026-11-30' })
    @ApiQuery({ name: 'ultimoContatoAte', required: false, type: String, description: 'Último contato neste dia ou antes (AAAA-MM-DD)', example: '2026-10-31' })
    @ApiResponse({ status: 200, description: 'Lista paginada de leads' })
    @ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
    @RequerPermissao(ENTIDADE.LEAD, 'ver')
    @Get()
    async leadBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('busca') busca?: string,
        @Query('meioContatoId', new ParseIntPipe({ optional: true })) meioContatoId?: number,
        @Query('criadoDe', ParseDataPipe) criadoDe?: string,
        @Query('criadoAte', ParseDataPipe) criadoAte?: string,
        @Query('ultimoContatoAte', ParseDataPipe) ultimoContatoAte?: string,
    ) {
        return responder(HttpStatus.OK, 'Leads encontrados.', async () => {
            const { leads, total } = await this.leadService.leadBuscarTodos(pagina, tamanho, {
                busca, meioContatoId, criadoDe, criadoAte, ultimoContatoAte,
            });
            return new ResponseDTO(HttpStatus.OK, 'Leads encontrados.', leads, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Lista os meios de contato (canais de origem do lead)' })
    @ApiResponse({ status: 200, description: 'Meios de contato' })
    @Get('meios-contato')
    async leadBuscarMeiosContato() {
        return responder(HttpStatus.OK, 'Meios de contato.', () => this.leadService.leadBuscarMeiosContato());
    }

    @ApiOperation({ summary: 'Busca um lead por ID' })
    @ApiParam({ name: 'id', description: 'ID do lead' })
    @ApiResponse({ status: 200, description: 'Lead encontrado' })
    @ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
    @ApiResponse({ status: 404, description: 'Lead não encontrado' })
    @RequerPermissao(ENTIDADE.LEAD, 'ver')
    @Get(':id')
    async leadBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Lead encontrado.', () => this.leadService.leadBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra um lead. Informe o e-mail ou o celular' })
    @ApiBody({ type: ILead })
    @ApiResponse({ status: 201, description: 'Lead cadastrado' })
    @ApiResponse({ status: 400, description: 'Sem e-mail e sem celular' })
    @ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
    @ApiResponse({ status: 404, description: 'Meio de contato não encontrado' })
    @RequerPermissao(ENTIDADE.LEAD, 'criar')
    @Post()
    async leadCadastrar(@Body() data: ILead) {
        return responder(HttpStatus.CREATED, 'Lead cadastrado.', () => this.leadService.leadCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza um lead, inclusive a data do último contato. Lead convertido não muda' })
    @ApiParam({ name: 'id', description: 'ID do lead' })
    @ApiBody({ type: ILeadParcial })
    @ApiResponse({ status: 200, description: 'Lead atualizado' })
    @ApiResponse({ status: 400, description: 'Sem e-mail e sem celular' })
    @ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
    @ApiResponse({ status: 404, description: 'Lead ou meio de contato não encontrado' })
    @ApiResponse({ status: 409, description: 'Lead já convertido em cliente' })
    @RequerPermissao(ENTIDADE.LEAD, 'editar')
    @Put(':id')
    async leadAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: ILeadParcial) {
        return responder(HttpStatus.OK, 'Lead atualizado.', () => this.leadService.leadAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um lead' })
    @ApiParam({ name: 'id', description: 'ID do lead' })
    @ApiResponse({ status: 200, description: 'Lead desativado' })
    @ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
    @ApiResponse({ status: 404, description: 'Lead não encontrado' })
    @RequerPermissao(ENTIDADE.LEAD, 'excluir')
    @Delete(':id')
    async leadDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Lead desativado.', () => this.leadService.leadDeletar(id));
    }
}
