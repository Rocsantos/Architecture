import { Module } from '@nestjs/common';
import { ClienteService } from './cliente.service.js';
import { ClienteController } from './cliente.controller.js';
import { PessoaFisicaModule } from '../pessoaFisica/pessoaFisica.module.js';
import { PessoaJuridicaModule } from '../pessoaJuridica/pessoaJuridica.module.js';

@Module({
    imports: [PessoaFisicaModule, PessoaJuridicaModule],
    controllers: [ClienteController],
    providers: [ClienteService],
    exports: [ClienteService],
})
export class ClienteModule { }
