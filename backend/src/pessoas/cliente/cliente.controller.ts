import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ClienteService } from './cliente.service.js';

@ApiTags('Clientes')
@Controller('cliente')
export class ClienteController {
    constructor(private readonly userService: ClienteService) { }

    @ApiOperation({ summary: 'Busca todos os clientes' })
    @ApiResponse({ status: 200, description: 'Lista de clientes' })
    @Get()
    findAll() {
        return this.userService.findAll();
    }

    @ApiOperation({ summary: 'Busca um cliente pelo cpf' })
    @ApiResponse({ status: 200, description: 'Cliente encontrado' })
    @ApiResponse({ status: 404, description: 'Cliente não encontrado' })
    @ApiParam({ name: 'cpf', description: 'CPF do cliente' })
    @Get(":cpf")
    findByCPF(@Param("cpf") cpf: string) {
        return this.userService.findByCPF(cpf);
    }
}
