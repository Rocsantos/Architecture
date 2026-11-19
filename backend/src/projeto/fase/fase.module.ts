import { Module } from '@nestjs/common';
import { FaseController } from './fase.controller.js';
import { FaseService } from './fase.service.js';

@Module({
    controllers: [FaseController],
    providers: [FaseService],
    exports: [FaseService],
})
export class FaseModule { }
