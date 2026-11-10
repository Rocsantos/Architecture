import { Module } from '@nestjs/common';
import { OrdemDeServicoModule } from '../ordemDeServico/ordemDeServico.module.js';
import { ProjetoController } from './projeto.controller.js';
import { ProjetoService } from './projeto.service.js';

@Module({
    imports: [OrdemDeServicoModule],
    controllers: [ProjetoController],
    providers: [ProjetoService],
    exports: [ProjetoService],
})
export class ProjetoModule { }
