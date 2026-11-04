import { Module } from '@nestjs/common';
import { ConfiguracaoService } from './configuracao.service.js';
import { ConfiguracaoController } from './configuracao.controller.js';
import { AdminGuard } from '../auth/admin.guard.js';

@Module({
    controllers: [ConfiguracaoController],
    providers: [ConfiguracaoService, AdminGuard],
    exports: [ConfiguracaoService],
})
export class ConfiguracaoModule { }
