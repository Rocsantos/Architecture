import { Module } from '@nestjs/common';
import { ImovelController } from './imovel.controller.js';
import { ImovelService } from './imovel.service.js';

@Module({
    controllers: [ImovelController],
    providers: [ImovelService],
    exports: [ImovelService],
})
export class ImovelModule { }
