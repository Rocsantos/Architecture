import { Module } from "@nestjs/common";
import { TipoServicoAssociadoController } from "./tipoServicoAssociado.controller.js";
import { TipoServicoAssociadoService } from "./tipoServicoAssociado.service.js";

@Module({
    imports: [],
    controllers: [TipoServicoAssociadoController],
    providers: [TipoServicoAssociadoService],
    exports: [TipoServicoAssociadoService],
})
export class TipoServicoAssociadoModule { }
