import { Module } from '@nestjs/common';
import { PessoaFisicaService } from './pessoaFisica.service.js';
import { PessoaFisicaController } from './pessoaFisica.controller.js';

@Module({
    controllers: [PessoaFisicaController],
    providers: [PessoaFisicaService],
    exports: [PessoaFisicaService],
})
export class PessoaFisicaModule {}
