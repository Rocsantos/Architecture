import { Module } from '@nestjs/common';
import { EtapaService } from './etapa.service.js';
import { EtapaController } from './etapa.controller.js';

@Module({
    controllers: [EtapaController],
    providers: [EtapaService],
    exports: [EtapaService],
})
export class EtapaModule { }
