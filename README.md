# Arch — Vital Soluções de Arquitetura

:tada: Repositório de estudo pessoal de uma arquitetura monolítica para gestão de um escritório de arquitetura (clientes, ordens de serviço, documentos, etapas e linha do tempo).

## Visão geral

| Projeto | Pasta | Stack | Descrição |
| :--- | :--- | :--- | :--- |
| **Backend & BD** | [`backend/`](backend/) | NestJS, Prisma ORM, MySQL 8 | API REST modular, autenticação JWT, Swagger |
| **Desktop App** | [`desktop/`](desktop/) | Tauri v2, Rust, React, Vite | Cliente nativo com System Tray e acesso a arquivos locais/UNC |
| **Documentação** | [`docs/`](docs/) | Docsify | ADRs, guias e governança |

### Serviços e portas

Valores padrão definidos em [`.env.example`](.env.example) (recomendado: `BACKEND_PORT=3001` e `MYSQL_PORT=3308`, que é o que o app desktop espera):

| Serviço | Container | Porta Host | Porta Interna |
| :--- | :--- | :--- | :--- |
| Backend API | `arch-backend` | `3001` | `3000` |
| MySQL | `arch-mysql` | `3308` | `3306` |
| Docsify | `arch-docs` (somente prod) | `3333` | `80` |
| Desktop (Vite dev server) | — | `1420` | — |

> A porta `3308` para o MySQL evita colisão com instalações nativas do MySQL no Windows.

---

## Pré-requisitos

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) com Docker Compose (para a instalação via Docker)
- [Node.js](https://nodejs.org/) LTS e [pnpm](https://pnpm.io/) (`npm i -g pnpm`) — para rodar o backend localmente
- [Rust](https://www.rust-lang.org/tools/install) e os [pré-requisitos do Tauri](https://v2.tauri.app/start/prerequisites/) (no Windows: Microsoft C++ Build Tools e WebView2) — para o app desktop

## Configuração do ambiente

Copie o arquivo de variáveis e ajuste os valores:

```bash
cp .env.example .env
```

| Variável | Uso |
| :--- | :--- |
| `BACKEND_PORT` | Porta do host para a API (use `3001`) |
| `MYSQL_PORT` | Porta do host para o MySQL (use `3308`) |
| `DOCS_PORT` | Porta do host para a documentação |
| `DATABASE_URL` | String de conexão do Prisma. Dentro do Docker o host é `arch-mysql:3306` |
| `JWT_SECRET` | Segredo para assinar os tokens JWT |
| `EMAIL_ADMIN` / `PASSWORD_ADMIN` | Usuário admin criado pelo seed. `PASSWORD_ADMIN` também é a senha `root` do MySQL |

> A senha em `DATABASE_URL` precisa ser igual a `PASSWORD_ADMIN`, pois é ela que define a senha `root` do MySQL.

---

## Opção 1 — Backend via Docker (recomendado)

Sobe a API e o banco já integrados. O container aplica as migrações (`prisma migrate deploy`), gera o Prisma Client ao iniciar e roda a API em modo watch, com o código de `backend/` montado como volume.

```bash
docker compose up -d --build
```

- API: http://localhost:3001
- Swagger: http://localhost:3001/api/docs
- MySQL: `localhost:3308` (database `gestao_escritorio`)

Comandos úteis:

```bash
# Logs da API
docker compose logs -f arch-backend

# Popular o banco: cargos, catálogo de permissões, situações, tags e o usuário admin
docker compose exec arch-backend npx prisma db seed

# Criar uma migração depois de alterar o schema (backend/prisma/migrations)
docker compose exec arch-backend npx prisma migrate dev --name descricao_em_snake_case

# Parar os serviços
docker compose down
```

### Produção

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Usa a imagem `production` (só dependências de produção), executa `prisma migrate deploy` e serve a documentação via NGINX em http://localhost:3333.

- **Banco novo:** depois da primeira subida, popule com `docker compose -f docker-compose.prod.yml exec arch-backend npx prisma db seed`.
- **Banco criado antes de `backend/prisma/migrations` existir** (com `db push`): marque a base uma vez antes de subir, e o `migrate deploy` aplica o resto. A migração de cargos copia cada papel antigo para um cargo de mesmo nome. Veja o ADR 006.

  ```bash
  docker compose -f docker-compose.prod.yml run --rm arch-backend npx prisma migrate resolve --applied 0_init
  ```

---

## Opção 2 — Instalação local

### Backend (NestJS)

1. Suba apenas o MySQL (via Docker ou use uma instalação local):

   ```bash
   docker compose up -d arch-mysql
   ```

2. Crie `backend/.env` apontando para o banco no host (`localhost`, não `arch-mysql`):

   ```env
   DATABASE_URL="mysql://root:<PASSWORD_ADMIN>@localhost:3308/gestao_escritorio"
   JWT_SECRET="chave-ultra-secreta-para-tokens-jwt"
   EMAIL_ADMIN="admin@exemplo.com"
   PASSWORD_ADMIN="<PASSWORD_ADMIN>"
   ```

3. Instale as dependências, gere o Prisma Client e aplique as migrações:

   ```bash
   cd backend
   pnpm install
   npx prisma generate
   npx prisma migrate deploy
   npx prisma db seed   # opcional: cria o usuário admin
   ```

4. Rode a API:

   ```bash
   pnpm start:dev
   ```

   Localmente a API escuta na porta **3000** (http://localhost:3000, Swagger em `/api/docs`). Como o desktop usa `3001` por padrão, ajuste a URL do backend no app (veja abaixo) ou prefira a Opção 1.

Outros scripts:

| Comando | Descrição |
| :--- | :--- |
| `pnpm build` | Compila para `dist/` |
| `pnpm start:prod` | Executa a versão compilada |
| `pnpm lint` | Lint com oxlint |
| `pnpm test` / `pnpm test:e2e` | Testes unitários / e2e (Vitest) |

O schema do Prisma é dividido em pastas por domínio em [`backend/prisma/schema/`](backend/prisma/schema/).

### Desktop (Tauri + React)

Com o backend em execução:

```bash
cd desktop
npm install
npm run tauri dev
```

O comando inicia o Vite em http://localhost:1420 e abre a janela nativa. A URL da API é definida em [`desktop/src/services/api.ts`](desktop/src/services/api.ts) (padrão `http://localhost:3001`).

Para gerar o instalador:

```bash
npm run tauri build
```

Comportamento esperado: fechar a janela **não** encerra o app — ele continua no System Tray. Use a opção **Sair** do menu do tray para encerrar o processo.

### Documentação (Docsify)

```bash
npx docsify-cli serve docs --port 3333
```

Acesse http://localhost:3333.

---

## Troubleshooting

- **Prisma Client desatualizado / não gerado**: reconstrua a imagem com `docker compose up -d --build arch-backend` (ou `npx prisma generate` na instalação local).
- **`port already allocated`**: verifique os containers ativos com `docker ps` e as portas no `.env`.
- **Desktop não conecta ao backend**: confirme que a API responde em http://localhost:3001/api/docs.

## Diretrizes para contribuição

Cada subprojeto tem suas regras próprias, também usadas por agentes de IA:

- Orquestração geral: [`CLAUDE.md`](CLAUDE.md)
- Backend: [`backend/GEMINI.md`](backend/GEMINI.md)
- Desktop: [`desktop/GEMINI.md`](desktop/GEMINI.md)
- Documentação: [`docs/GEMINI.md`](docs/GEMINI.md)

## Licença

Veja [LICENSE](LICENSE).
