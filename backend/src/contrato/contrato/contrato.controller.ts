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
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import ResponseDTO from '../../utils/responseDTO.js';
import {
    ContratoService,
    IAditivoContrato,
    IArquivoContrato,
    IAssinaturaContrato,
    IContrato,
    IContratoParcial,
    IVersaoContrato,
} from './contrato.service.js';

type RequisicaoAutenticada = { user: { id: string } };

/** Versões, aditivos, PDFs e assinatura alteram o contrato: exigem `editar` em CONTRATO. */
@ApiTags('Contratos')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('contrato')
export class ContratoController {
    constructor(private readonly contratoService: ContratoService) { }

    @ApiOperation({ summary: 'Busca os contratos ativos com paginação, do mais novo para o mais antigo' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiQuery({ name: 'clienteId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tipoServicoId', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'titulo', required: false, type: String, example: 'reforma' })
    @ApiResponse({ status: 200, description: 'Lista paginada de contratos' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'ver')
    @Get()
    async contratoBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
        @Query('clienteId', new ParseIntPipe({ optional: true })) clienteId?: number,
        @Query('tipoServicoId', new ParseIntPipe({ optional: true })) tipoServicoId?: number,
        @Query('titulo') titulo?: string,
    ) {
        return this.responder(HttpStatus.OK, 'Contratos encontrados.', async () => {
            const { contratos, total } = await this.contratoService.contratoBuscarTodos(pagina, tamanho, { clienteId, tipoServicoId, titulo });
            return new ResponseDTO(HttpStatus.OK, 'Contratos encontrados.', contratos, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca um contrato com as versões e os aditivos' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiResponse({ status: 200, description: 'Contrato encontrado' })
    @ApiResponse({ status: 404, description: 'Contrato não encontrado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'ver')
    @Get(':id')
    async contratoBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return this.responder(HttpStatus.OK, 'Contrato encontrado.', () => this.contratoService.contratoBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Mostra o texto do modelo mesclado com os dados do contrato, sem gravar' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiResponse({ status: 200, description: 'Prévia do texto' })
    @ApiResponse({ status: 404, description: 'Contrato não encontrado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'ver')
    @Get(':id/previa')
    async contratoBuscarPrevia(@Param('id', ParseIntPipe) id: number) {
        return this.responder(HttpStatus.OK, 'Prévia do contrato.', () => this.contratoService.contratoBuscarPrevia(id));
    }

    @ApiOperation({ summary: 'Cadastra um contrato em rascunho' })
    @ApiBody({ type: IContrato })
    @ApiResponse({ status: 201, description: 'Contrato cadastrado' })
    @ApiResponse({ status: 400, description: 'O imóvel não pertence ao cliente' })
    @ApiResponse({ status: 404, description: 'Cliente, imóvel, modelo ou tipo de serviço não encontrado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'criar')
    @Post()
    async contratoCadastrar(@Body() data: IContrato) {
        return this.responder(HttpStatus.CREATED, 'Contrato cadastrado.', () => this.contratoService.contratoCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza um contrato. Depois da assinatura, só título e observação mudam' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiBody({ type: IContratoParcial })
    @ApiResponse({ status: 200, description: 'Contrato atualizado' })
    @ApiResponse({ status: 400, description: 'O imóvel não pertence ao cliente' })
    @ApiResponse({ status: 404, description: 'Contrato, cliente, imóvel, modelo ou tipo de serviço não encontrado' })
    @ApiResponse({ status: 409, description: 'Contrato assinado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Put(':id')
    async contratoAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IContratoParcial) {
        return this.responder(HttpStatus.OK, 'Contrato atualizado.', () => this.contratoService.contratoAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Desativa um contrato. Versões, aditivos e PDFs ficam guardados' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiResponse({ status: 200, description: 'Contrato desativado' })
    @ApiResponse({ status: 404, description: 'Contrato não encontrado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'excluir')
    @Delete(':id')
    async contratoDeletar(@Param('id', ParseIntPipe) id: number) {
        return this.responder(HttpStatus.OK, 'Contrato desativado.', () => this.contratoService.contratoDeletar(id));
    }

    @ApiOperation({ summary: 'Sela uma versão nova do texto. Recusada depois da assinatura' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiBody({ type: IVersaoContrato })
    @ApiResponse({ status: 201, description: 'Versão selada' })
    @ApiResponse({ status: 400, description: 'Campo de mesclagem desconhecido' })
    @ApiResponse({ status: 404, description: 'Contrato não encontrado' })
    @ApiResponse({ status: 409, description: 'Contrato assinado: a mudança vira aditivo' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Post(':id/versao')
    async contratoCadastrarVersao(@Param('id', ParseIntPipe) id: number, @Body() data: IVersaoContrato, @Req() req: RequisicaoAutenticada) {
        return this.responder(HttpStatus.CREATED, 'Versão selada.', () => this.contratoService.contratoCadastrarVersao(id, data, req.user.id));
    }

    @ApiOperation({ summary: 'Registra o caminho do PDF da versão, gerado no desktop' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiParam({ name: 'versaoId', description: 'ID da versão' })
    @ApiBody({ type: IArquivoContrato })
    @ApiResponse({ status: 200, description: 'PDF registrado' })
    @ApiResponse({ status: 404, description: 'Versão não encontrada' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Put(':id/versao/:versaoId/pdf')
    async contratoRegistrarPdfVersao(
        @Param('id', ParseIntPipe) id: number,
        @Param('versaoId', ParseIntPipe) versaoId: number,
        @Body() data: IArquivoContrato,
    ) {
        return this.responder(HttpStatus.OK, 'PDF registrado.', () => this.contratoService.contratoRegistrarPdfVersao(id, versaoId, data));
    }

    @ApiOperation({ summary: 'Registra o PDF assinado da última versão e marca o contrato como assinado' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiParam({ name: 'versaoId', description: 'ID da versão' })
    @ApiBody({ type: IAssinaturaContrato })
    @ApiResponse({ status: 200, description: 'Contrato assinado' })
    @ApiResponse({ status: 404, description: 'Contrato ou versão não encontrados' })
    @ApiResponse({ status: 409, description: 'Contrato já assinado ou versão que não é a última' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Put(':id/versao/:versaoId/assinatura')
    async contratoAssinarVersao(
        @Param('id', ParseIntPipe) id: number,
        @Param('versaoId', ParseIntPipe) versaoId: number,
        @Body() data: IAssinaturaContrato,
    ) {
        return this.responder(HttpStatus.OK, 'Contrato assinado.', () => this.contratoService.contratoAssinarVersao(id, versaoId, data));
    }

    @ApiOperation({ summary: 'Sela um aditivo. Só para contrato assinado' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiBody({ type: IAditivoContrato })
    @ApiResponse({ status: 201, description: 'Aditivo selado' })
    @ApiResponse({ status: 400, description: 'Campo de mesclagem desconhecido' })
    @ApiResponse({ status: 404, description: 'Contrato não encontrado' })
    @ApiResponse({ status: 409, description: 'Contrato ainda não assinado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Post(':id/aditivo')
    async contratoCadastrarAditivo(@Param('id', ParseIntPipe) id: number, @Body() data: IAditivoContrato, @Req() req: RequisicaoAutenticada) {
        return this.responder(HttpStatus.CREATED, 'Aditivo selado.', () => this.contratoService.contratoCadastrarAditivo(id, data, req.user.id));
    }

    @ApiOperation({ summary: 'Registra o caminho do PDF do aditivo, gerado no desktop' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiParam({ name: 'aditivoId', description: 'ID do aditivo' })
    @ApiBody({ type: IArquivoContrato })
    @ApiResponse({ status: 200, description: 'PDF registrado' })
    @ApiResponse({ status: 404, description: 'Aditivo não encontrado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Put(':id/aditivo/:aditivoId/pdf')
    async contratoRegistrarPdfAditivo(
        @Param('id', ParseIntPipe) id: number,
        @Param('aditivoId', ParseIntPipe) aditivoId: number,
        @Body() data: IArquivoContrato,
    ) {
        return this.responder(HttpStatus.OK, 'PDF registrado.', () => this.contratoService.contratoRegistrarPdfAditivo(id, aditivoId, data));
    }

    @ApiOperation({ summary: 'Registra o PDF assinado do aditivo' })
    @ApiParam({ name: 'id', description: 'ID do contrato' })
    @ApiParam({ name: 'aditivoId', description: 'ID do aditivo' })
    @ApiBody({ type: IAssinaturaContrato })
    @ApiResponse({ status: 200, description: 'Aditivo assinado' })
    @ApiResponse({ status: 404, description: 'Aditivo não encontrado' })
    @ApiResponse({ status: 409, description: 'Aditivo já assinado' })
    @RequerPermissao(ENTIDADE.CONTRATO, 'editar')
    @Put(':id/aditivo/:aditivoId/assinatura')
    async contratoAssinarAditivo(
        @Param('id', ParseIntPipe) id: number,
        @Param('aditivoId', ParseIntPipe) aditivoId: number,
        @Body() data: IAssinaturaContrato,
    ) {
        return this.responder(HttpStatus.OK, 'Aditivo assinado.', () => this.contratoService.contratoAssinarAditivo(id, aditivoId, data));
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
