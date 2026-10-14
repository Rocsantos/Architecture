import { Controller, Body, Get, Param, Post } from '@nestjs/common';
import { PessoaFisicaService } from './pessoaFisica.service.js';

@Controller('pf')
export class PessoaFisicaController {
    constructor(private readonly pessoaFisicaService: PessoaFisicaService) { }

    @Post()
    create(@Body() body: any) {
        return this.pessoaFisicaService.create(body);
    }

    @Get()
    findAll() {
        return this.pessoaFisicaService.findAll();
    }

    @Get(':id')
    findById(@Param('id') id: string) {
        return this.pessoaFisicaService.findById(id);
    }
}
