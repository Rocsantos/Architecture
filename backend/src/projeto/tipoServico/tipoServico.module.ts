import { Module } from "@nestjs/common";
import { TipoServicoController } from "./tipoServico.controller.js";
import { TipoServicoService } from "./tipoServico.service.js";

@Module({
    imports: [],
    controllers: [TipoServicoController],
    providers: [TipoServicoService],
    exports: [TipoServicoService],
})
export class TipoServicoModule { }
