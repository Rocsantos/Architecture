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
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { BriefingService, IArquivoBriefing, IBriefing, IBriefingParcial, IRespostasBriefing } from './briefing.service.js';

type RequisicaoAutenticada = { user: { id: string } };

/** Briefing de cliente ou lead, preenchido pela equipe a partir de um modelo (ADR 016) */
@ApiTags('Briefings')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@ApiResponse({ status: 403, description: 'Sem a permissão exigida em BRIEFING' })
@UseGuards(JwtAuthGuard)
@Controller('briefing')
export class BriefingController {
    constructor(private readonly briefingService: BriefingService) { }

    @ApiOperation({ summary: 'Busca os briefings ativos com paginação, do mais recente para o mais antigo' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'clienteId', required: false, type: Number, example: 3 })
    @ApiQuery({ name: 'leadId', required: false, type: Number, example: 2 })
    @ApiQuery({ name: 'busca', required: false, type: String, description: 'Parte do título, do nome do cliente ou do lead', example: 'vale verde' })
    @ApiQuery({ name: 'dataInicio', required: false, type: String, example: '2026-11-01' })
    @ApiQuery({ name: 'dataFim', required: false, type: String, example: '2026-11-30' })
    @ApiResponse({ status: 200, description: 'Lista paginada de briefings' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'ver')
    @Get()
    async briefingBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
        @Query('leadId', new ParseIntPipe({ optional: true })) leadId?: number,
        @Query('busca') busca?: string,
        @Query('dataInicio') dataInicio?: string,
        @Query('dataFim') dataFim?: string,
    ) {
        return responder(HttpStatus.OK, 'Briefings encontrados.', async () => {
            const { briefings, total } = await this.briefingService.briefingBuscarTodos(pagina, tamanho, { clienteId, leadId, busca, dataInicio, dataFim });
            return new ResponseDTO(HttpStatus.OK, 'Briefings encontrados.', briefings, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca um briefing com os campos em árvore, as respostas e os obrigatórios pendentes' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiResponse({ status: 200, description: 'Briefing encontrado' })
    @ApiResponse({ status: 404, description: 'Briefing não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'ver')
    @Get(':id')
    async briefingBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Briefing encontrado.', () => this.briefingService.briefingBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Relatório geral do briefing: respostas em texto, na ordem do formulário' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiResponse({ status: 200, description: 'Relatório do briefing' })
    @ApiResponse({ status: 404, description: 'Briefing não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'ver')
    @Get(':id/relatorio')
    async briefingBuscarRelatorio(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Relatório do briefing.', () => this.briefingService.briefingBuscarRelatorio(id));
    }

    @ApiOperation({ summary: 'Sugestão do contrato que nasce do briefing: cliente, título e imóveis com os tipos de serviço' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiResponse({ status: 200, description: 'Sugestão do contrato' })
    @ApiResponse({ status: 400, description: 'Briefing de lead ainda não convertido' })
    @ApiResponse({ status: 404, description: 'Briefing não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'ver')
    @Get(':id/contrato')
    async briefingBuscarContrato(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Sugestão do contrato.', () => this.briefingService.briefingBuscarContrato(id));
    }

    @ApiOperation({ summary: 'Cria o briefing com a cópia dos campos do modelo' })
    @ApiBody({ type: IBriefing })
    @ApiResponse({ status: 201, description: 'Briefing cadastrado' })
    @ApiResponse({ status: 400, description: 'Sem cliente nem lead, ou lead de outro cliente' })
    @ApiResponse({ status: 404, description: 'Modelo, cliente ou lead não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'criar')
    @Post()
    async briefingCadastrar(@Body() data: IBriefing, @Req() req: RequisicaoAutenticada) {
        return responder(HttpStatus.CREATED, 'Briefing cadastrado.', () => this.briefingService.briefingCadastrar(data, req.user.id));
    }

    @ApiOperation({ summary: 'Cria os imóveis do cliente a partir dos endereços do briefing, para o contrato' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiResponse({ status: 201, description: 'Imóveis criados ou vinculados' })
    @ApiResponse({ status: 400, description: 'Briefing de lead, com pendências ou com endereço incompleto' })
    @ApiResponse({ status: 403, description: 'Exige Criar ou Editar em Clientes' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'ver')
    @Post(':id/imoveis')
    async briefingCriarImoveis(@Param('id', ParseIntPipe) id: number, @Req() req: RequisicaoAutenticada) {
        return responder(HttpStatus.CREATED, 'Imóveis do briefing prontos.', () => this.briefingService.briefingCriarImoveis(id, req.user.id));
    }

    @ApiOperation({ summary: 'Atualiza título, data, cliente ou lead. O cliente não muda depois de feito um contrato' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiBody({ type: IBriefingParcial })
    @ApiResponse({ status: 200, description: 'Briefing atualizado' })
    @ApiResponse({ status: 404, description: 'Briefing, cliente ou lead não encontrado' })
    @ApiResponse({ status: 409, description: 'Briefing com contrato não muda de cliente' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'editar')
    @Put(':id')
    async briefingAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IBriefingParcial) {
        return responder(HttpStatus.OK, 'Briefing atualizado.', () => this.briefingService.briefingAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Grava todas as respostas do formulário. As que não vierem são apagadas' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiBody({ type: IRespostasBriefing })
    @ApiResponse({ status: 200, description: 'Respostas gravadas' })
    @ApiResponse({ status: 400, description: 'Resposta fora do formato do campo' })
    @ApiResponse({ status: 404, description: 'Briefing, campo ou item do catálogo não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'criar', 'editar')
    @Put(':id/respostas')
    async briefingSalvarRespostas(@Param('id', ParseIntPipe) id: number, @Body() data: IRespostasBriefing) {
        return responder(HttpStatus.OK, 'Respostas gravadas.', () => this.briefingService.briefingSalvarRespostas(id, data));
    }

    @ApiOperation({ summary: 'Registra o caminho do PDF do relatório, gravado pelo desktop na pasta do cliente' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiBody({ type: IArquivoBriefing })
    @ApiResponse({ status: 200, description: 'PDF registrado' })
    @ApiResponse({ status: 400, description: 'Briefing de lead ainda não convertido' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'criar', 'editar')
    @Put(':id/pdf')
    async briefingRegistrarPdf(@Param('id', ParseIntPipe) id: number, @Body() data: IArquivoBriefing) {
        return responder(HttpStatus.OK, 'PDF do relatório registrado.', () => this.briefingService.briefingRegistrarPdf(id, data));
    }

    @ApiOperation({ summary: 'Desativa o briefing. Contratos feitos com ele continuam ligados' })
    @ApiParam({ name: 'id', description: 'ID do briefing' })
    @ApiResponse({ status: 200, description: 'Briefing desativado' })
    @ApiResponse({ status: 404, description: 'Briefing não encontrado' })
    @RequerPermissao(ENTIDADE.BRIEFING, 'excluir')
    @Delete(':id')
    async briefingDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Briefing desativado.', () => this.briefingService.briefingDeletar(id));
    }
}
