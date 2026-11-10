import {
    applyDecorators,
    Body,
    Controller,
    DefaultValuePipe,
    Delete,
    Get,
    HttpStatus,
    Param,
    ParseBoolPipe,
    ParseEnumPipe,
    ParseIntPipe,
    ParseUUIDPipe,
    Post,
    Put,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { ParseDataPipe, ParseListaCodigoPipe, ParseListaIntPipe } from '../../utils/consulta.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { CATEGORIA_SITUACAO } from '../situacao/situacao.service.js';
import {
    IEtapaChecklist,
    IOrdemDeServico,
    IOrdemDeServicoParcial,
    ISituacaoOS,
    ITagsOS,
    OrdemDeServicoService,
    PAPEL_OS,
    type PapelOS,
} from './ordemDeServico.service.js';

type RequisicaoAutenticada = { user: { id: string } };

/** Documentação dos filtros comuns à lista e ao painel de prazos */
const ApiFiltrosOS = () => applyDecorators(
    ApiQuery({ name: 'clienteId', required: false, type: Number, description: 'OS de um cliente' }),
    ApiQuery({ name: 'projetoId', required: false, type: Number, description: 'OS de um projeto' }),
    ApiQuery({ name: 'usuarioId', required: false, type: String, description: 'UUID do usuário responsável ou revisor' }),
    ApiQuery({ name: 'papel', required: false, enum: Object.values(PAPEL_OS), description: 'Restringe usuarioId a responsável ou a revisor' }),
    ApiQuery({ name: 'situacaoId', required: false, type: String, description: 'IDs de situação separados por vírgula', example: '1,2' }),
    ApiQuery({ name: 'categoria', required: false, type: String, description: 'Códigos de categoria separados por vírgula', example: 'EM_ANDAMENTO,EM_REVISAO' }),
    ApiQuery({ name: 'tagId', required: false, type: String, description: 'IDs de tag separados por vírgula: OS com pelo menos uma delas', example: '1,3' }),
);

@ApiTags('Ordens de Serviço')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('os')
export class OrdemDeServicoController {
    constructor(private readonly ordemDeServicoService: OrdemDeServicoService) { }

    @ApiOperation({ summary: 'Busca as OS ativas com paginação, pelo prazo. Serve à lista e às visões (Gantt, linha do tempo e Kanban)' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiFiltrosOS()
    @ApiQuery({ name: 'abertas', required: false, type: Boolean, description: 'true: só OS fora da categoria Concluída, incluindo as sem situação' })
    @ApiQuery({ name: 'de', required: false, type: String, description: 'Início do período (AAAA-MM-DD): OS cuja faixa início → prazo cruza o período', example: '2026-11-01' })
    @ApiQuery({ name: 'ate', required: false, type: String, description: 'Fim do período (AAAA-MM-DD). OS sem início conta só o dia do prazo', example: '2026-12-31' })
    @ApiResponse({ status: 200, description: 'Lista paginada de ordens de serviço' })
    @ApiResponse({ status: 400, description: 'Filtro fora do formato, ou período invertido' })
    @ApiResponse({ status: 403, description: 'Cargo sem Ver em OS' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get()
    async ordemDeServicoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
        @Query('projetoId', new ParseIntPipe({ optional: true })) projetoId?: number,
        @Query('usuarioId', new ParseUUIDPipe({ optional: true })) usuarioId?: string,
        @Query('papel', new ParseEnumPipe(PAPEL_OS, { optional: true })) papel?: PapelOS,
        @Query('situacaoId', ParseListaIntPipe) situacaoIds?: number[],
        @Query('categoria', new ParseListaCodigoPipe(Object.values(CATEGORIA_SITUACAO))) categorias?: string[],
        @Query('tagId', ParseListaIntPipe) tagIds?: number[],
        @Query('abertas', new ParseBoolPipe({ optional: true })) abertas?: boolean,
        @Query('de', ParseDataPipe) de?: string,
        @Query('ate', ParseDataPipe) ate?: string,
    ) {
        return responder(HttpStatus.OK, 'Ordens de serviço encontradas.', async () => {
            const { ordensDeServico, total } = await this.ordemDeServicoService.ordemDeServicoBuscarTodos(pagina, tamanho, {
                clienteId, projetoId, usuarioId, papel, situacaoIds, categorias, tagIds, abertas, de, ate,
            });
            return new ResponseDTO(HttpStatus.OK, 'Ordens de serviço encontradas.', ordensDeServico, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Painel de prazos: OS abertas atrasadas, vencendo hoje e nos próximos 7 dias, e o total por categoria' })
    @ApiFiltrosOS()
    @ApiResponse({ status: 200, description: 'Totais e as primeiras OS de cada grupo, pelo prazo' })
    @ApiResponse({ status: 400, description: 'Filtro fora do formato' })
    @ApiResponse({ status: 403, description: 'Cargo sem Ver em OS' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get('prazos')
    async ordemDeServicoBuscarPrazos(
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
        @Query('projetoId', new ParseIntPipe({ optional: true })) projetoId?: number,
        @Query('usuarioId', new ParseUUIDPipe({ optional: true })) usuarioId?: string,
        @Query('papel', new ParseEnumPipe(PAPEL_OS, { optional: true })) papel?: PapelOS,
        @Query('situacaoId', ParseListaIntPipe) situacaoIds?: number[],
        @Query('categoria', new ParseListaCodigoPipe(Object.values(CATEGORIA_SITUACAO))) categorias?: string[],
        @Query('tagId', ParseListaIntPipe) tagIds?: number[],
    ) {
        return responder(HttpStatus.OK, 'Painel de prazos.', () => this.ordemDeServicoService.ordemDeServicoBuscarPrazos({
            clienteId, projetoId, usuarioId, papel, situacaoIds, categorias, tagIds,
        }));
    }

    @ApiOperation({ summary: 'Busca uma ordem de serviço com checklist, documentos e histórico de situação' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiResponse({ status: 200, description: 'Ordem de serviço encontrada' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço não encontrada' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Get(':id')
    async ordemDeServicoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Ordem de serviço encontrada.', () => this.ordemDeServicoService.ordemDeServicoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma OS num projeto. Cliente e imóvel vêm do contrato, e o checklist nasce das etapas' })
    @ApiBody({ type: IOrdemDeServico })
    @ApiResponse({ status: 201, description: 'Ordem de serviço cadastrada' })
    @ApiResponse({ status: 400, description: 'Situação inicial concluída ou início depois do prazo' })
    @ApiResponse({ status: 404, description: 'Projeto, usuário, situação ou tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Tipo de serviço repetido' })
    @RequerPermissao(ENTIDADE.OS, 'criar')
    @Post()
    async ordemDeServicoCadastrar(@Body() data: IOrdemDeServico) {
        return responder(HttpStatus.CREATED, 'Ordem de serviço cadastrada.', () => this.ordemDeServicoService.ordemDeServicoCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza uma OS. A situação muda por PUT /os/:id/situacao' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiBody({ type: IOrdemDeServicoParcial })
    @ApiResponse({ status: 200, description: 'Ordem de serviço atualizada' })
    @ApiResponse({ status: 400, description: 'Mudança de situação, de projeto, de cliente ou de imóvel numa OS de projeto' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço ou vínculo não encontrado' })
    @ApiResponse({ status: 409, description: 'Imóvel de outro cliente ou tipo de serviço repetido' })
    @RequerPermissao(ENTIDADE.OS, 'editar')
    @Put(':id')
    async ordemDeServicoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IOrdemDeServicoParcial) {
        return responder(HttpStatus.OK, 'Ordem de serviço atualizada.', () => this.ordemDeServicoService.ordemDeServicoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Muda a situação. Responsável, revisor ou quem edita OS. Só o revisor conclui, a partir da revisão' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiBody({ type: ISituacaoOS })
    @ApiResponse({ status: 200, description: 'Situação alterada e registrada no histórico' })
    @ApiResponse({ status: 400, description: 'Devolução sem ressalva' })
    @ApiResponse({ status: 403, description: 'Usuário fora da OS, ou conclusão e reabertura por quem não é o revisor' })
    @ApiResponse({ status: 409, description: 'Conclusão fora da revisão, ou a OS já está na situação' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Put(':id/situacao')
    async ordemDeServicoAlterarSituacao(
        @Param('id', ParseIntPipe) id: number,
        @Body() data: ISituacaoOS,
        @Req() req: RequisicaoAutenticada,
    ) {
        return responder(HttpStatus.OK, 'Situação alterada.', () => this.ordemDeServicoService.ordemDeServicoAlterarSituacao(id, data, req.user.id));
    }

    @ApiOperation({ summary: 'Marca ou desmarca um item do checklist. Responsável, revisor ou quem edita OS' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiParam({ name: 'itemId', description: 'ID do item do checklist (LinhaDoTempo)' })
    @ApiBody({ type: IEtapaChecklist })
    @ApiResponse({ status: 200, description: 'Item atualizado' })
    @ApiResponse({ status: 403, description: 'Usuário fora da OS' })
    @ApiResponse({ status: 404, description: 'OS ou item não encontrado' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Put(':id/checklist/:itemId')
    async ordemDeServicoMarcarEtapa(
        @Param('id', ParseIntPipe) id: number,
        @Param('itemId', ParseIntPipe) itemId: number,
        @Body() data: IEtapaChecklist,
        @Req() req: RequisicaoAutenticada,
    ) {
        return responder(HttpStatus.OK, 'Checklist atualizado.', () => this.ordemDeServicoService.ordemDeServicoMarcarEtapa(id, itemId, data, req.user.id));
    }

    @ApiOperation({ summary: 'Substitui as tags da OS. Responsável, revisor ou quem edita OS' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiBody({ type: ITagsOS })
    @ApiResponse({ status: 200, description: 'Tags atualizadas' })
    @ApiResponse({ status: 403, description: 'Usuário fora da OS' })
    @ApiResponse({ status: 404, description: 'OS não encontrada, ou tag inexistente ou inativa' })
    @RequerPermissao(ENTIDADE.OS, 'ver')
    @Put(':id/tags')
    async ordemDeServicoAlterarTags(
        @Param('id', ParseIntPipe) id: number,
        @Body() data: ITagsOS,
        @Req() req: RequisicaoAutenticada,
    ) {
        return responder(HttpStatus.OK, 'Tags atualizadas.', () => this.ordemDeServicoService.ordemDeServicoAlterarTags(id, data, req.user.id));
    }

    @ApiOperation({ summary: 'Desativa uma ordem de serviço' })
    @ApiParam({ name: 'id', description: 'ID da ordem de serviço' })
    @ApiResponse({ status: 200, description: 'Ordem de serviço desativada' })
    @ApiResponse({ status: 404, description: 'Ordem de serviço não encontrada' })
    @RequerPermissao(ENTIDADE.OS, 'excluir')
    @Delete(':id')
    async ordemDeServicoDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Ordem de serviço desativada.', () => this.ordemDeServicoService.ordemDeServicoDeletar(id));
    }
}
