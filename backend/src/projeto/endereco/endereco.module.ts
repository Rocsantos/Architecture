import { Module } from '@nestjs/common';
import { EnderecoService } from './endereco.service.js';
import { EnderecoController } from './endereco.controller.js';

@Module({
    controllers: [EnderecoController],
    providers: [EnderecoService],
    exports: [EnderecoService],
})
export class EnderecoModule { }
