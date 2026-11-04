import { Body, Controller, Get, Param, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { ConfiguracaoService, IConfiguracaoValor } from './configuracao.service.js';

@ApiTags('Configurações')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('configuracao')
export class ConfiguracaoController {
    constructor(private readonly configuracaoService: ConfiguracaoService) { }

    @ApiOperation({ summary: 'Lista todas as configurações da plataforma' })
    @ApiResponse({ status: 200, description: 'Lista de configurações' })
    @Get()
    configuracaoBuscarTodas() {
        return this.configuracaoService.configuracaoBuscarTodas();
    }

    @ApiOperation({ summary: 'Busca uma configuração pela chave' })
    @ApiParam({ name: 'chave', example: 'CAMINHO_DOCUMENTOS' })
    @ApiResponse({ status: 200, description: 'Configuração encontrada' })
    @ApiResponse({ status: 404, description: 'Chave inexistente' })
    @Get(':chave')
    configuracaoBuscarPorChave(@Param('chave') chave: string) {
        return this.configuracaoService.configuracaoBuscarPorChave(chave);
    }

    @ApiOperation({ summary: 'Atualiza uma configuração (somente ADMIN)' })
    @ApiParam({ name: 'chave', example: 'CAMINHO_DOCUMENTOS' })
    @ApiBody({ type: IConfiguracaoValor })
    @ApiResponse({ status: 200, description: 'Configuração atualizada' })
    @ApiResponse({ status: 401, description: 'Não autenticado' })
    @ApiResponse({ status: 403, description: 'Usuário sem permissão ADMIN' })
    @UseGuards(AdminGuard)
    @Put(':chave')
    configuracaoAtualizar(
        @Param('chave') chave: string,
        @Body() body: IConfiguracaoValor,
        @Req() req: { user: { id: string } },
    ) {
        return this.configuracaoService.configuracaoAtualizar(chave, body?.valor, req.user.id);
    }
}
