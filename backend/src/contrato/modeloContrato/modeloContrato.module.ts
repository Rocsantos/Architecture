import { Module } from '@nestjs/common';
import { ModeloContratoController } from './modeloContrato.controller.js';
import { ModeloContratoService } from './modeloContrato.service.js';

@Module({
    controllers: [ModeloContratoController],
    providers: [ModeloContratoService],
    exports: [ModeloContratoService],
})
export class ModeloContratoModule { }
