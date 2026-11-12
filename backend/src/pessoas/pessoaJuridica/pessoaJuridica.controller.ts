import { Body, Controller, DefaultValuePipe, Delete, Get, HttpStatus, Param, ParseIntPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard.js';
import { ENTIDADE, RequerPermissao } from '../../auth/permissao.guard.js';
import { responder } from '../../utils/responder.js';
import ResponseDTO from '../../utils/responseDTO.js';
import { IPessoaJuridica, IPessoaJuridicaParcial, PessoaJuridicaService } from './pessoaJuridica.service.js';

@ApiTags('Pessoa Jurídica')
@ApiBearerAuth()
@ApiResponse({ status: 401, description: 'Token ausente, inválido ou expirado' })
@ApiResponse({ status: 403, description: 'O cargo do usuário não permite a ação' })
@UseGuards(JwtAuthGuard)
@Controller('pj')
export class PessoaJuridicaController {
    constructor(private readonly pessoaJuridicaService: PessoaJuridicaService) { }

    @ApiOperation({ summary: 'Busca todas as pessoas jurídicas com paginação' })
    @ApiQuery({ name: 'pagina', required: false, type: Number, example: 1 })
    @ApiQuery({ name: 'tamanho', required: false, type: Number, example: 10 })
    @ApiResponse({ status: 200, description: 'Lista paginada de pessoas jurídicas' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get()
    async pessoaJuridicaBuscarTodos(
        @Query('pagina', new DefaultValuePipe(1), ParseIntPipe) pagina: number,
        @Query('tamanho', new DefaultValuePipe(10), ParseIntPipe) tamanho: number,
    ) {
        return responder(HttpStatus.OK, 'Empresas encontradas.', async () => {
            const { pessoasJuridicas, total } = await this.pessoaJuridicaService.pessoaJuridicaBuscarTodos(pagina, tamanho);
            return new ResponseDTO(HttpStatus.OK, 'Empresas encontradas.', pessoasJuridicas, pagina, tamanho, total);
        });
    }

    @ApiOperation({ summary: 'Busca uma pessoa jurídica pelo CNPJ, para vincular uma empresa já cadastrada' })
    @ApiParam({ name: 'cnpj', description: 'CNPJ, apenas números', example: '12345678000199' })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica encontrada' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get('cnpj/:cnpj')
    async pessoaJuridicaBuscarPorCNPJ(@Param('cnpj') cnpj: string) {
        return responder(HttpStatus.OK, 'Empresa encontrada.', () => this.pessoaJuridicaService.pessoaJuridicaBuscarPorCNPJ(cnpj.replace(/\D/g, '')));
    }

    @ApiOperation({ summary: 'Busca uma pessoa jurídica por ID' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica encontrada' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'ver')
    @Get(':id')
    async pessoaJuridicaBuscarPorId(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Empresa encontrada.', () => this.pessoaJuridicaService.pessoaJuridicaBuscarPorId(id));
    }

    @ApiOperation({ summary: 'Cadastra uma pessoa jurídica. Representante e contato são opcionais' })
    @ApiBody({ type: IPessoaJuridica })
    @ApiResponse({ status: 201, description: 'Pessoa jurídica cadastrada' })
    @ApiResponse({ status: 404, description: 'Representante não encontrado' })
    @ApiResponse({ status: 409, description: 'CNPJ já cadastrado' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Post()
    async pessoaJuridicaCadastrar(@Body() data: IPessoaJuridica) {
        return responder(HttpStatus.CREATED, 'Empresa cadastrada.', () => this.pessoaJuridicaService.pessoaJuridicaCadastrar(data));
    }

    @ApiOperation({ summary: 'Atualiza uma pessoa jurídica' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiBody({ type: IPessoaJuridicaParcial })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica atualizada' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica ou representante não encontrado' })
    @ApiResponse({ status: 409, description: 'CNPJ conflitante com outro cadastro' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'criar', 'editar')
    @Put(':id')
    async pessoaJuridicaAtualizar(@Param('id', ParseIntPipe) id: number, @Body() data: IPessoaJuridicaParcial) {
        return responder(HttpStatus.OK, 'Empresa atualizada.', () => this.pessoaJuridicaService.pessoaJuridicaAtualizar(id, data));
    }

    @ApiOperation({ summary: 'Exclui uma pessoa jurídica sem vínculos' })
    @ApiParam({ name: 'id', description: 'ID da pessoa jurídica' })
    @ApiResponse({ status: 200, description: 'Pessoa jurídica excluída' })
    @ApiResponse({ status: 404, description: 'Pessoa jurídica não encontrada' })
    @RequerPermissao(ENTIDADE.CLIENTE, 'excluir')
    @Delete(':id')
    async pessoaJuridicaDeletar(@Param('id', ParseIntPipe) id: number) {
        return responder(HttpStatus.OK, 'Empresa excluída.', () => this.pessoaJuridicaService.pessoaJuridicaDeletar(id));
    }
}
