import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UserModule } from './pessoas/user/user.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ClienteModule } from './pessoas/cliente/cliente.module.js';
import { PessoaFisicaModule } from './pessoas/pessoaFisica/pessoaFisica.module.js';
import { PessoaJuridicaModule } from './pessoas/pessoaJuridica/pessoaJuridica.module.js';
import { ServicoModule } from './projeto/servico/servico.module.js';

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
        UserModule,
        AuthModule,
        ClienteModule,
        PessoaFisicaModule,
        PessoaJuridicaModule,
        ServicoModule,
    ],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule { }
