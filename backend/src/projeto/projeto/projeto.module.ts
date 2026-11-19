import { Module } from '@nestjs/common';
import { ProjetoController } from './projeto.controller.js';
import { ProjetoService } from './projeto.service.js';

@Module({
    controllers: [ProjetoController],
    providers: [ProjetoService],
    exports: [ProjetoService],
})
export class ProjetoModule { }
