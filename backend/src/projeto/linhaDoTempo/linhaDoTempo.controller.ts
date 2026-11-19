import { Body, Controller, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import { IFluxo } from '../fase/fluxo.js';
import { ILinhaDoTempo, ILinhaDoTempoParcial, LinhaDoTempoService } from './linhaDoTempo.service.js';

/** Fluxograma do projeto (ADR 013). Ver exige Ver em Projetos; mudar exige Editar em Projetos. */
@ApiTags('Linha do Tempo do Projeto')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@ApiParam({ name: 'projetoId', description: 'ID do projeto' })
@UseGuards(JwtAuthGuard)
@Controller('projeto/:projetoId/linha-do-tempo')
export class LinhaDoTempoController {
    constructor(private readonly linhaDoTempoService: LinhaDoTempoService) { }

    @ApiOperation({ summary: 'Fluxograma do projeto: fases, etapas com as OS de cada uma e setas' })
    @ApiResponse({ status: 200, description: 'Linha do tempo do projeto' })
    @ApiResponse({ status: 404, description: 'Projeto não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'ver')
    @Get()
    async linhaDoTempoBuscarPorProjeto(@Param('projetoId', ParseIntPipe) projetoId: number) {
        return responder(HttpStatus.OK, 'Linha do tempo encontrada.', () => this.linhaDoTempoService.linhaDoTempoBuscarPorProjeto(projetoId));
    }

    @ApiOperation({ summary: 'Cria uma etapa à mão no fim da coluna da fase' })
    @ApiBody({ type: ILinhaDoTempo })
    @ApiResponse({ status: 201, description: 'Etapa criada' })
    @ApiResponse({ status: 400, description: 'Fase inexistente ou inativa' })
    @ApiResponse({ status: 404, description: 'Projeto ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Post()
    async linhaDoTempoCadastrar(@Param('projetoId', ParseIntPipe) projetoId: number, @Body() data: ILinhaDoTempo) {
        return responder(HttpStatus.CREATED, 'Etapa criada.', () => this.linhaDoTempoService.linhaDoTempoCadastrar(projetoId, data));
    }

    @ApiOperation({ summary: 'Traz as etapas dos templates dos tipos do contrato que ainda não estão no projeto' })
    @ApiResponse({ status: 201, description: 'Etapas copiadas e a linha do tempo atualizada' })
    @ApiResponse({ status: 404, description: 'Projeto não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Post('templates')
    async linhaDoTempoCopiarTemplates(@Param('projetoId', ParseIntPipe) projetoId: number) {
        return responder(HttpStatus.CREATED, 'Templates aplicados.', () => this.linhaDoTempoService.linhaDoTempoCopiarTemplates(projetoId));
    }

    @ApiOperation({ summary: 'Grava o fluxograma: fase e posição das etapas e as setas entre elas' })
    @ApiBody({ type: IFluxo })
    @ApiResponse({ status: 200, description: 'Fluxograma gravado' })
    @ApiResponse({ status: 400, description: 'Etapa repetida, seta inválida ou fase inativa' })
    @ApiResponse({ status: 404, description: 'Etapa de outro projeto ou removida' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Put('fluxo')
    async linhaDoTempoSalvarFluxo(@Param('projetoId', ParseIntPipe) projetoId: number, @Body() data: IFluxo) {
        return responder(HttpStatus.OK, 'Fluxograma gravado.', () => this.linhaDoTempoService.linhaDoTempoSalvarFluxo(projetoId, data));
    }

    @ApiOperation({ summary: 'Muda título, descrição, tipo ou conclusão de uma etapa' })
    @ApiParam({ name: 'itemId', description: 'ID da etapa na linha do tempo' })
    @ApiBody({ type: ILinhaDoTempoParcial })
    @ApiResponse({ status: 200, description: 'Etapa atualizada' })
    @ApiResponse({ status: 404, description: 'Etapa ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Put(':itemId')
    async linhaDoTempoAtualizar(
        @Param('projetoId', ParseIntPipe) projetoId: number,
        @Param('itemId', ParseIntPipe) itemId: number,
        @Body() data: ILinhaDoTempoParcial,
    ) {
        return responder(HttpStatus.OK, 'Etapa atualizada.', () => this.linhaDoTempoService.linhaDoTempoAtualizar(projetoId, itemId, data));
    }

    @ApiOperation({ summary: 'Tira a etapa do fluxograma. Etapa com OS ativa não sai' })
    @ApiParam({ name: 'itemId', description: 'ID da etapa na linha do tempo' })
    @ApiResponse({ status: 200, description: 'Etapa removida' })
    @ApiResponse({ status: 404, description: 'Etapa não encontrada' })
    @ApiResponse({ status: 409, description: 'A etapa tem OS ativas' })
    @RequerPermissao(ENTIDADE.PROJETO, 'editar')
    @Delete(':itemId')
    async linhaDoTempoDeletar(@Param('projetoId', ParseIntPipe) projetoId: number, @Param('itemId', ParseIntPipe) itemId: number) {
        return responder(HttpStatus.OK, 'Etapa removida.', () => this.linhaDoTempoService.linhaDoTempoDeletar(projetoId, itemId));
    }
}
