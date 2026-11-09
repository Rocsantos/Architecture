import { Module } from '@nestjs/common';
import { ContratoController } from './contrato.controller.js';
import { ContratoService } from './contrato.service.js';

@Module({
    controllers: [ContratoController],
    providers: [ContratoService],
    exports: [ContratoService],
})
export class ContratoModule { }
