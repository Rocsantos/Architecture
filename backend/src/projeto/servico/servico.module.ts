import { Module } from "@nestjs/common";
import { ServicoController } from "./servico.controller.js";
import { ServicoService } from "./servico.service.js";

@Module({
    imports: [],
    controllers: [ServicoController],
    providers: [ServicoService],
    exports: [ServicoService],
})
export class ServicoModule { }
