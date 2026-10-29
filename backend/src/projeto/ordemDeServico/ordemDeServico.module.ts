import { Module } from '@nestjs/common';
import { OrdemDeServicoService } from './ordemDeServico.service.js';
import { OrdemDeServicoController } from './ordemDeServico.controller.js';

@Module({
    controllers: [OrdemDeServicoController],
    providers: [OrdemDeServicoService],
    exports: [OrdemDeServicoService],
})
export class OrdemDeServicoModule { }
