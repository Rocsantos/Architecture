import { Module } from '@nestjs/common';
import { PessoaJuridicaService } from './pessoaJuridica.service.js';
import { PessoaJuridicaController } from './pessoaJuridica.controller.js';

@Module({
    controllers: [PessoaJuridicaController],
    providers: [PessoaJuridicaService],
    exports: [PessoaJuridicaService],
})
export class PessoaJuridicaModule {}
