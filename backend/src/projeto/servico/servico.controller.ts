import {
    Controller,
    Body, Param, Query,
    HttpException, HttpStatus,
    Get, Post, Put, Delete,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBody } from '@nestjs/swagger';
import { IServico, ServicoService } from './servico.service.js';

@ApiTags('Servicos')
@Controller('servico')
export class ServicoController {
    constructor(private readonly servicoService: ServicoService) { }

    @ApiOperation({ summary: 'Criar um Serviço' })
    @ApiBody({
        schema: {
            type: 'IServico',
            example: {
                titulo: 'Arquitetura Residencial',
                descrricao: 'Criação do projeto do zero'
            }
        }
    })
    @ApiResponse({ status: 201, description: 'Serviço criado com sucesso.' })
    @ApiResponse({ status: 400, description: 'Dados inválidos.' })
    @ApiResponse({ status: 401, description: 'Não autorizado.' })

    @Post('tipo')
    create(@Body() servico: any) {
        const novoServico = this.servicoService.cadastrarTipoServico(servico);
        if (!novoServico)
            throw new HttpException({
                status: 400,
                error: `Dados inválidos`
            }, HttpStatus.BAD_REQUEST);
        return novoServico;
    }

    @ApiOperation({ summary: 'Listar todos os Serviços' })
    @ApiResponse({ status: 200, type: IServico })
    @ApiResponse({ status: 400, description: 'Erro ao buscar serviços' })
    @Get('tipo')
    findAll() {
        const servicos = this.servicoService.buscarTodosTiposServico();
        if (!servicos)
            throw new HttpException({
                status: 400,
                error: `Erro ao buscar serviços!`
            }, HttpStatus.BAD_REQUEST);
        return servicos;
    }

    @ApiOperation({ summary: 'Buscar um serviço com seus associados' })
    @ApiParam({ name: 'id', description: 'Id do serviço' })
    @ApiResponse({ status: 200, type: IServico })
    @Get('tipo/:id')
    findById(@Param('id') id: string) {
        const servico = this.servicoService.buscarTipoServicoPorId(parseInt(id));
        if (!servico)
            throw new HttpException({
                status: 400,
                error: `Erro ao buscar serviço!`
            }, HttpStatus.BAD_REQUEST);
        return servico;
    }

    @ApiOperation({ summary: 'Atualizar um Serviço' })
    @ApiParam({ name: 'id', description: 'Id do serviço' })
    @ApiBody({
        schema: {
            type: 'IServico',
            example: {
                titulo: 'Arquitetura Residencial',
                descrricao: 'Criação do projeto do zero'
            }
        }
    })
    @ApiResponse({ status: 200, type: IServico })
    @Put('tipo/:id')
    update(@Param('id') id: string, @Body() servico: any) {
        return this.servicoService.atualizarTipoServico(parseInt(id), servico);
    }

    @ApiOperation({ summary: 'Deletar um Serviço' })
    @ApiParam({ name: 'id', description: 'Id do serviço' })
    @ApiResponse({ status: 200, type: IServico })
    @Delete('tipo/:id')
    delete(@Param('id') id: string) {
        return this.servicoService.deletarTipoServico(parseInt(id));
    }

    @ApiOperation({ summary: 'Criar um Serviço Associado' })
    @ApiBody({
        schema: {
            type: 'IServico',
            example: {
                servicoPai: 1,
                servicoFilho: 2
            }
        }
    })
    @ApiResponse({ status: 201, description: 'Serviço associado criado com sucesso.' })
    @ApiResponse({ status: 400, description: 'Dados inválidos.' })
    @ApiResponse({ status: 401, description: 'Não autorizado.' })

    @Post('associado')
    createAssociado(@Body() servico: any) {
        const { servicoPaiId, servicoFilhoId } = servico;
        return this.servicoService.cadastrarTipoServicoAssociado(servicoPaiId, servicoFilhoId);
    }

    @ApiOperation({ summary: 'Deletar um Serviço Associado' })
    @ApiParam({ name: 'servicoPaiId', description: 'Id do serviço pai' })
    @ApiParam({ name: 'servicoFilhoId', description: 'Id do serviço filho' })
    @ApiResponse({ status: 200, type: IServico })
    @Delete('associado/')
    deleteAssociado(@Query('servicoPaiId') servicoPaiId: string, @Query('servicoFilhoId') servicoFilhoId: string) {
        console.log('\n\n\n\n\nEsta entrando neste endpoint Deletar Associação entre Serviços...');
        console.log('Id do serviço pai: ', servicoPaiId);
        console.log('Id do serviço filho: ', servicoFilhoId);
        return this.servicoService.deletarTipoServicoAssociado(parseInt(servicoPaiId), parseInt(servicoFilhoId));
    }
}
