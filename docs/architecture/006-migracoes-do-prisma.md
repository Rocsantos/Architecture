# ADR 006 — Migrações versionadas do Prisma

**Status:** Proposto · **Data:** 2026-11-09

## Contexto
O banco era sincronizado com `prisma db push`, sem histórico. O `docker-compose.prod.yml` já rodava `prisma migrate deploy`, mas não existia nenhuma migração, então um banco de produção novo ficaria vazio. Um banco existente também não teria como receber a troca de papéis por cargos (ADRs 004 e 005) sem perder o papel de cada usuário.

Havia ainda dois problemas na imagem de produção:
- o CLI `prisma` estava em `devDependencies`, e a imagem instala só dependências de produção. O `npx prisma migrate deploy` baixaria a versão mais recente do Prisma, incompatível com a 6.19 do projeto;
- a etapa de produção copiava `node_modules/.prisma` da etapa de build, mas com pnpm o client gerado fica dentro de `node_modules/.pnpm`. A cópia falhava, e a imagem de produção não chegava a ser construída;
- o Prisma marca o `package.json#prisma` como obsoleto.

## Opções consideradas
1. **Uma única migração com o schema atual**: simples, mas não atualiza um banco que já está no schema antigo.
2. **Base no último commit antes dos cargos e uma migração de transição com cópia de dados**: atende tanto a um banco novo quanto a um banco antigo.

## Decisão
Opção 2.

**Configuração**
- `backend/prisma.config.ts` substitui o `package.json#prisma`, com `schema`, `migrations.path` (`prisma/migrations`) e `migrations.seed`.
- Com o arquivo de configuração, o Prisma não carrega o `.env` sozinho. O próprio arquivo chama `process.loadEnvFile()`, que não sobrescreve variáveis já definidas, como o `DATABASE_URL` do docker-compose.
- `prisma` passou para `dependencies`, e o Dockerfile copia o `prisma.config.ts` nas etapas de desenvolvimento e de produção. A etapa de produção roda `prisma generate` em vez de copiar o client da etapa de build.
- O `pnpm-lock.yaml` foi atualizado com o pnpm 8 do Dockerfile. Ele estava sem `class-validator` e `class-transformer`, que só constavam no `package-lock.json`.

**Migrações** (`backend/prisma/migrations/`)
- `0_init`: o schema do commit `e3376c7`, gerado com `prisma migrate diff --from-empty`.
- `20261109120000_cargos_permissoes_equipe`: escrita à mão a partir do diff gerado. A ordem é:
  1. cria `Cargo` e as colunas novas de `Usuario`;
  2. copia cada papel de `Permissao` para um cargo de mesmo nome e liga cada usuário ao cargo do seu papel;
  3. remove `Usuario.permissaoId`, transforma `Permissao` em catálogo e cria `CargoPermissao`.

  O seed completa o catálogo e o checklist dos cargos padrão.

**Fluxo**
- Desenvolvimento: o container roda `migrate deploy` e `prisma generate` ao subir. Para mudar o schema, `prisma migrate dev --name ...`, com revisão do SQL gerado.
- Produção: `migrate deploy`, como já estava, e `prisma db seed` num banco novo.
- Banco criado antes da pasta existir: `prisma migrate resolve --applied 0_init` e depois `migrate deploy`.

**Verificação** (em bancos temporários no mesmo MySQL, apagados depois)
- **Banco vazio:** as duas migrações e o seed rodaram, e `migrate diff --exit-code` contra o schema atual não apontou diferença.
- **Banco com o schema de `e3376c7` e sem histórico:**
  - o `migrate deploy` recusou rodar sem a base marcada (`P3005`);
  - com a base marcada, cada usuário recebeu o cargo do seu papel, inclusive um papel criado pelo escritório;
  - o schema final ficou igual ao atual.
- **Banco de desenvolvimento:** sem diferença com o schema, foi marcado com as duas migrações. `migrate status` mostra "up to date".
- **Imagem de produção:** é construída, traz o Prisma 6.19.3, o `prisma.config.ts` e as migrações, e a API sobe a partir dela.

## Consequências
- `db push` deixa de ser usado. Uma mudança de schema sem migração não chega à produção.
- No MySQL, DDL não roda em transação. Se uma migração falhar no meio, o banco precisa ser corrigido à mão antes de rodar de novo.
- Um papel antigo que não existe no seed vira um cargo com o checklist vazio, e o ADMIN precisa marcar as permissões dele.
- Um banco num schema mais antigo que `e3376c7` não deve ser marcado com `0_init` sem antes comparar o schema com `prisma migrate diff --from-url ... --to-schema-datamodel`.
- `migrate dev` cria um banco temporário de sombra, o que exige que o usuário do `DATABASE_URL` possa criar bancos. O `root` do docker-compose pode.
