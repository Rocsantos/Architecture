import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';

import { AuthModule } from './auth/auth.module.js';
import { ClienteModule } from './pessoas/cliente/cliente.module.js';
import { PessoaFisicaModule } from './pessoas/pessoaFisica/pessoaFisica.module.js';
import { PessoaJuridicaModule } from './pessoas/pessoaJuridica/pessoaJuridica.module.js';
import { UsuarioModule } from './pessoas/usuario/usuario.module.js';
import { CargoModule } from './pessoas/cargo/cargo.module.js';
import { LeadModule } from './pessoas/lead/lead.module.js';

import { OrdemDeServicoModule } from './projeto/ordemDeServico/ordemDeServico.module.js';
import { SituacaoModule } from './projeto/situacao/situacao.module.js';
import { ServicoModule } from './projeto/servico/servico.module.js';
import { TipoServicoModule } from './projeto/tipoServico/tipoServico.module.js';
import { TipoServicoAssociadoModule } from './projeto/tipoServicoAssociado/tipoServicoAssociado.module.js';
import { DocumentoModule } from './projeto/documento/documento.module.js';
import { ImovelModule } from './projeto/imovel/imovel.module.js';
import { EtapaModule } from './projeto/etapa/etapa.module.js';
import { FaseModule } from './projeto/fase/fase.module.js';
import { LinhaDoTempoModule } from './projeto/linhaDoTempo/linhaDoTempo.module.js';
import { ProjetoModule } from './projeto/projeto/projeto.module.js';
import { TagModule } from './projeto/tag/tag.module.js';
import { ConfiguracaoModule } from './configuracao/configuracao.module.js';

import { ModeloContratoModule } from './contrato/modeloContrato/modeloContrato.module.js';
import { ContratoModule } from './contrato/contrato/contrato.module.js';
import { ModeloBriefingModule } from './briefing/modeloBriefing/modeloBriefing.module.js';
import { BriefingModule } from './briefing/briefing/briefing.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
    imports: [
        // Distributed tracing, auto-correlated logs, request/job metrics, error
        // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
        ObserveModule.forRoot({
            appKey: process.env.BACKEND_APP_KEY ?? 'YOUR_APP_KEY',
            appSecret: process.env.JWT_SECRET ?? 'YOUR_APP_SECRET',
            serviceId: process.env.BACKEND_SERVICE_ID ?? 'YOU_SERVICE_ID',
        }),
        PrismaModule,
        UsuarioModule,
        CargoModule,
        AuthModule,
        ClienteModule,
        PessoaFisicaModule,
        PessoaJuridicaModule,
        LeadModule,
        OrdemDeServicoModule,
        SituacaoModule,
        ServicoModule,
        TipoServicoModule,
        TipoServicoAssociadoModule,
        DocumentoModule,
        ImovelModule,
        EtapaModule,
        FaseModule,
        LinhaDoTempoModule,
        ConfiguracaoModule,
        ModeloContratoModule,
        ContratoModule,
        ModeloBriefingModule,
        BriefingModule,
        ProjetoModule,
        TagModule,
    ],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule { }
