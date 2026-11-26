import { Module } from '@nestjs/common';
import { ModeloBriefingController } from './modeloBriefing.controller.js';
import { ModeloBriefingService } from './modeloBriefing.service.js';

@Module({
    controllers: [ModeloBriefingController],
    providers: [ModeloBriefingService],
    exports: [ModeloBriefingService],
})
export class ModeloBriefingModule { }
