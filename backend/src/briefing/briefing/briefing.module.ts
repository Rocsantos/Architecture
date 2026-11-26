import { Module } from '@nestjs/common';
import { BriefingController } from './briefing.controller.js';
import { BriefingService } from './briefing.service.js';

@Module({
    controllers: [BriefingController],
    providers: [BriefingService],
    exports: [BriefingService],
})
export class BriefingModule { }
