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
*(Observação: O arquivo `prisma/schema.prisma` gerado já foi substituído por nós. Se você recriar o backend, garanta que o schema.prisma esteja com o model Usuario).*

```bash
# Gera o módulo de Usuário
npx nest g resource usuario --no-spec
```

### Frontend (React + Vite)
```bash
# Inicializa o projeto Vite (caso ainda não tenha rodado)
npx -y create-vite frontend --template react-ts
cd frontend

# Instala as dependências necessárias
npm install tailwindcss postcss autoprefixer @tanstack/react-query @uppy/core @uppy/react @uppy/dashboard
npx tailwindcss init -p
```
*(Nota: Os arquivos `tailwind.config.js` e `main.tsx` já foram gerados com a configuração certa).*

## 2. Iniciar a Orquestração Docker

Certifique-se que o Docker está **ativo** em sua máquina.

Na pasta raiz (`*\Architecture\`), execute:
```bash
docker-compose up -d
```

### Serviços Criados:
- **Frontend**: http://localhost:5174
- **Backend**: http://localhost:3001
- **MySQL**: localhost:3307 (database: `gestao_escritorio`)
- **MinIO (Console)**: http://localhost:9001 (User: admin / Pass: admin123)

## 3. Rodar as Migrations do Banco de Dados (Desenvolvimento)

Com os containers de Dev rodando, o banco já deve ser sincronizado automaticamente, mas se precisar forçar manualmente, rode no diretório `backend`:
```bash
# Gera os tipos do Prisma e cria a tabela no banco
npx prisma db push
```

## 4. Ambiente de Produção

Para rodar o ambiente otimizado para produção (imagens mais leves, frontend via NGINX e sem volumes de código atrelados):

```bash
docker-compose -f docker-compose.prod.yml up -d --build
```
*(No ambiente de produção, o frontend estará acessível na porta 80 por padrão, e o backend usará `prisma migrate deploy` garantindo a integridade dos dados).*
