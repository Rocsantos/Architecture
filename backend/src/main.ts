import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { criarValidationPipe } from './utils/validacao.js';

async function bootstrap() {
    const app = await NestFactory.create(AppModule, {
        instrument: ObserveInstrument,
    });

    // Habilitando CORS para permitir requisições do frontend
    app.enableCors({ origin: '*' });

    // Valida os DTOs (class-validator) e descarta campos não declarados
    // Mensagens traduzidas para português em utils/validacao.ts
    app.useGlobalPipes(criarValidationPipe());

    // Configuração do Swagger
    const config = new DocumentBuilder()
        .setTitle('Vital Soluções de Arquitetura')
        .setDescription('Documentação da API REST do Vital Arch')
        .setVersion('0.2')
        .addBearerAuth()
        .addTag('Autenticação', 'Endpoints para login e registro')
        .addTag('Usuários', 'Gestão de usuários do sistema')
        .addTag('Clientes', 'Gestão de clientes e seus dados cadastrais')
        .addTag('Pessoa Física', 'Cadastro e consulta de pessoas físicas e RG')
        .addTag('Pessoa Jurídica', 'Empresas, representante legal, contrato social e contato')
        .addTag('Leads', 'Interessados que ainda não são clientes e o último contato com cada um')
        .addTag('Ordens de Serviço', 'Controle e fluxo das ordens de serviço')
        .addTag('Situação', 'Gestão de status e situações de projetos')
        .addTag('Tipos de Serviço', 'Catálogo de tipos de serviços arquitetônicos')
        .addTag('Tipos de Serviço Associados', 'Relações de dependência entre serviços')
        .addTag('Serviços Vinculados', 'Vínculo de serviços a ordens de serviço')
        .addTag('Documentos', 'Gestão de documentos e vínculos com entidades')
        .addTag('Imóveis', 'Imóveis dos clientes, proprietário e vínculos N:N')
        .addTag('Etapas e Templates', 'Etapas dos tipos de serviço: os cards do template do fluxograma')
        .addTag('Fases', 'Catálogo das fases, as colunas do fluxograma')
        .addTag('Linha do Tempo do Projeto', 'Fluxograma do projeto copiado dos templates na assinatura do contrato')
        .addTag('Configurações', 'Configurações globais da plataforma')
        .addTag('Cargos', 'Cargos e checklist de permissões por entidade')
        .addTag('Modelos de Contrato', 'Textos com campos de mesclagem por tipo de serviço')
        .addTag('Contratos', 'Contratos, versões seladas, aditivos e PDF assinado')
        .addTag('Projetos', 'Projeto do contrato assinado e OS sugeridas')
        .addTag('Tags', 'Catálogo de tags das ordens de serviço')
        .build();

    const document = SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('api/docs', app, document);

    await app.listen(3000);
}
await bootstrap();
