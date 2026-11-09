# Guia de Configuração Rápida - Gestão Escritório

Este guia detalha como inicializar o ambiente de desenvolvimento local.

## Pré-requisitos
- Node.js instalado na máquina local (para scaffold inicial, se não for usar container).
- Docker e Docker Compose rodando.

## 1. Scaffold Inicial (Criar Projetos Base)

Abra um terminal na pasta raiz do projeto (`*\Architecture\`) e rode:

### Backend (NestJS)
```bash
# Inicializa o projeto NestJS
npx -y @nestjs/cli new backend --package-manager npm --strict --skip-git

# Instala e inicializa o Prisma
cd backend
npm install prisma --save-dev
npm install @prisma/client
npx prisma init
```
*(Observação: o schema fica dividido em pastas por domínio em `backend/prisma/schema/`, e as migrações em `backend/prisma/migrations/`, como define `backend/prisma.config.ts`.)*

```bash
# Gera o módulo de Usuário
npx nest g resource usuario --no-spec
```

### Desktop
```bash
# 1. Criação do projeto base com Vite + React + TS e integração com o Tauri
npm create tauri-app@latest desktop -- --manager npm --template react-ts

# 2. Entrar no diretório criado
cd desktop

# 3. Instalar as dependências do Node
npm install
```
*(O desktop usa um design system próprio em `desktop/src/App.css`, sem Tailwind.)*

## 2. Iniciar a Orquestração Docker

Certifique-se que o Docker está **ativo** em sua máquina.

Na pasta raiz (`*\Architecture\`), execute:
```bash
docker-compose up -d
```

### Serviços Criados:
- **Backend**: http://localhost:3001 (Swagger em http://localhost:3001/api/docs)
- **MySQL**: localhost:3308 (database: `gestao_escritorio`)

A documentação não tem serviço no ambiente de desenvolvimento. Para vê-la:
```bash
npx docsify-cli serve docs -p 3333
```

## 3. Migrações do Banco de Dados (Desenvolvimento)

Ao subir, o container `arch-backend` aplica as migrações pendentes (`prisma migrate deploy`) e gera o Prisma Client. Depois de alterar o schema, crie a migração e revise o SQL gerado:
```bash
docker-compose exec arch-backend npx prisma migrate dev --name descricao_em_snake_case
```

Para popular um banco novo (cargos, catálogo de permissões, situações, tags e o usuário admin):
```bash
docker-compose exec arch-backend npx prisma db seed
```

Se o seu banco foi criado antes de `backend/prisma/migrations` existir (com `db push`), marque a base uma vez:
```bash
docker-compose exec arch-backend npx prisma migrate resolve --applied 0_init
docker-compose exec arch-backend npx prisma migrate deploy
```

## 4. Ambiente de Produção

Para rodar o ambiente otimizado para produção (imagens mais leves, documentação via NGINX e sem volumes de código atrelados):

```bash
docker-compose -f docker-compose.prod.yml up -d --build
```
*(No ambiente de produção, a documentação fica na porta 3333, e o backend usa `prisma migrate deploy`, aplicando só as migrações versionadas.)*
