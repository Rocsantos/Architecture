import { Module } from '@nestjs/common';
import { ConfiguracaoService } from './configuracao.service.js';
import { ConfiguracaoController } from './configuracao.controller.js';

@Module({
    controllers: [ConfiguracaoController],
    providers: [ConfiguracaoService],
    exports: [ConfiguracaoService],
})
export class ConfiguracaoModule { }
