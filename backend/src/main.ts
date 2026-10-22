import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
    const app = await NestFactory.create(AppModule, {
        instrument: ObserveInstrument,
    });

    // Habilitando CORS para permitir requisições do frontend
    app.enableCors({ origin: '*' });

    // Configuração do Swagger
    const config = new DocumentBuilder()
        .setTitle('Vital Soluções de Arquitetura')
        .setDescription('Documentação da API do Vital')
        .setVersion('0.1')
        .addTag('Autenticação')
        .addTag('Clientes')
        .addTag('Funcionários')
        .build();

    const document = SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('api/docs', app, document);

    await app.listen(3000);
}
await bootstrap();
