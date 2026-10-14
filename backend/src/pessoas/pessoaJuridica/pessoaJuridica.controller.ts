import { Controller, Body, Get, Param, Post } from '@nestjs/common';
import { PessoaJuridicaService } from './pessoaJuridica.service.js';

@Controller('pj')
export class PessoaJuridicaController {
    constructor(private readonly pessoaJuridicaService: PessoaJuridicaService) { }

    @Post()
    create(@Body() body: any) {
        return this.pessoaJuridicaService.create(body);
    }

    @Get()
    findAll() {
        return this.pessoaJuridicaService.findAll();
    }

    @Get(':id')
    findById(@Param('id') id: string) {
        return this.pessoaJuridicaService.findById(id);
    }
}
