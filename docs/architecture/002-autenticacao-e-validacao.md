# ADR 002 — Autenticação obrigatória e validação de DTOs

**Status:** Proposto · **Data:** 2026-11-05

## Contexto
A Fase 1 do roadmap (`docs/inspiracao/lumehaus3d.md`, seção 7) corrige o que travava o fluxo antes de criar contratos e projetos:

- Só `/configuracao` exigia token. Qualquer cliente na rede podia ler e alterar clientes, OS e usuários, e `POST /auth/register` era público.
- O `JwtStrategy` devolvia `email`, que não existe no payload do token, e o segredo tinha um valor de reserva no código.
- Os DTOs não tinham validação. Tipos errados só falhavam no Prisma, com erro 500.
- `LinhaDoTempo.dataConclusao` usava `@updatedAt`, então qualquer alteração da linha "concluía" a etapa.
- No desktop, `servicos.service.ts` chamava rotas inexistentes (`/servico/tipo`, `/servico/associado`) e caía em silêncio no `localStorage`. `api.ts` lia `BACKEND_URL`, que o Vite não expõe sem o prefixo `VITE_`, e só o service de configuração enviava o token.

## Opções consideradas
1. **Guard global (`APP_GUARD`) com decorator `@Publico()`**: protege rotas futuras por padrão, mas esconde a regra e foge do modelo já usado em `configuracao.controller.ts`.
2. **`@UseGuards(JwtAuthGuard)` em cada controller**: explícito e igual ao modelo existente. O risco é esquecer o guard num controller novo, e a rule `backend.auth.md` e a skill `novo-modulo-backend` cobrem isso.
3. **Validação manual nas services**: sem dependência nova, mas repetitiva e fora da rule `backend.dto.md`.
4. **`class-validator` com `ValidationPipe` global**: padrão do NestJS e já previsto na rule.

## Decisão
Opções 2 e 4.

**Backend**
- Todo controller de domínio tem `@ApiBearerAuth()`, `@UseGuards(JwtAuthGuard)` e `@ApiResponse` 401 na classe. Ficam públicos só `POST /auth/login` e `GET /` (health check usado pelo desktop).
- `POST /auth/register` e `POST`, `PUT` e `DELETE /usuario` exigem `ADMIN` (`AdminGuard`). `PUT /usuario` podia trocar `permissaoId`, o que permitiria a qualquer usuário se tornar administrador.
- `JWT_SECRET` é lido por `jwtSecret()` (`backend/src/auth/jwt.constants.ts`). Sem a variável, a API não sobe. `request.user` é `{ id, username }`.
- `ValidationPipe({ whitelist: true, transform: true })` global em `main.ts`. Dependências novas: `class-validator` e `class-transformer`.
- Cada DTO `I<Model>` tem decorators do `class-validator` com `@MaxLength` igual ao schema. O `PUT` usa `I<Model>Parcial extends PartialType(I<Model>)`, porque o desktop envia atualizações parciais (ex.: `{ pjId: null }`, `{ copiaCpf: true }`). Campos gerados pelo banco (`id`, `criadoEm`, `dataCriacao`) saíram dos DTOs de entrada.
- `IPessoaJuridica.representanteId` ficou opcional no DTO, porque no cadastro de cliente ele vem da PF. `pessoaJuridicaCadastrar` lança 400 se faltar.
- `LinhaDoTempo.dataConclusao` não tem mais `@updatedAt`. É data de negócio, gravada pela service. A coluna do banco não muda (`@updatedAt` só age no Prisma Client).

**Desktop**
- `request()` envia o token da sessão por padrão. `token: null` desliga o envio, como no login.
- Uma resposta 401 dispara o evento `arch:sessao-expirada`, e o `AuthProvider` encerra a sessão.
- A URL vem de `VITE_BACKEND_URL` (ver `desktop/.env.example`), com padrão `http://localhost:3001`.
- `servicos.service.ts` usa `/tipo-servico` (lista pelo catálogo paginado) e `/tipo-servico-associado`, sem fallback local. O erro aparece na tela.

**Outros:** vírgulas do `data/scripts/PopulaTipoServico.sql`, `depends_on` e host do MySQL no `docker-compose.prod.yml`, `minWidth` e `minHeight` do `tauri.conf.json`.

## Consequências
- Um campo não declarado no DTO é descartado em silêncio pelo `whitelist`. Campo novo no payload exige campo novo no DTO. `backend/src/utils/validacao.spec.ts` cobre os payloads atuais do desktop.
- As mensagens do `class-validator` saem em português. O `criarValidationPipe()` (`backend/src/utils/validacao.ts`) traduz as mensagens padrão, inclui o caminho do campo (`pf.rg.uf`, `servicos[0].tipoServicoId`) e responde `{ statusCode: 400, error: 'Dados inválidos', message: [...] }`. Campo vazio mostra só "é obrigatório". Mensagem personalizada no decorator (`message`) é mantida. Decorator novo do `class-validator` precisa de tradução na tabela `TRADUCOES`, senão a mensagem sai em inglês.
- Erros de login e de token respondem com o status HTTP real e corpo `ResponseDTO`:
  - `POST /auth/login`: 400 com os campos faltando, 401 "Usuário ou senha incorretos." (mesma mensagem para usuário inexistente e senha errada, para não revelar quais usuários existem; o motivo exato vai para o log do `arch-backend`), 503 com o banco fora do ar e 500 nos demais casos, com o detalhe no log.
  - `JwtAuthGuard`: 401 com "Token de acesso não informado", "Token de acesso inválido" ou "Sessão expirada".
  - O desktop mostra a mensagem do backend na tela de login.
- Os controllers continuam devolvendo o dado puro, sem `ResponseDTO`. Migrar exige mudar o desktop junto, então fica para quando cada controller for tocado.
- O token expira em 1 dia. O usuário volta para o login quando isso acontece.
- Rotas novas precisam do guard. A Fase 2 troca o `AdminGuard` pelo guard genérico de papéis (`@Papeis(...)`).
- Este ADR ocupa o número 002. Os ADRs previstos no roadmap para as Fases 2 a 5 passam a ser 003 a 006.
