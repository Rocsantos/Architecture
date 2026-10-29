import { Module } from '@nestjs/common';
import { SituacaoController } from './situacao.controller.js';
import { SituacaoService } from './situacao.service.js';

@Module({
    imports: [],
    controllers: [SituacaoController],
    providers: [SituacaoService],
    exports: [SituacaoService],
})
export class SituacaoModule { }
