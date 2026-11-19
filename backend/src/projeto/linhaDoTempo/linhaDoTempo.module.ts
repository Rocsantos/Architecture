import { Module } from '@nestjs/common';
import { LinhaDoTempoController } from './linhaDoTempo.controller.js';
import { LinhaDoTempoService } from './linhaDoTempo.service.js';

@Module({
    controllers: [LinhaDoTempoController],
    providers: [LinhaDoTempoService],
    exports: [LinhaDoTempoService],
})
export class LinhaDoTempoModule { }
