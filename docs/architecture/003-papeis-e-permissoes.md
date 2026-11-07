# ADR 003 — Papéis e permissões

**Status:** Substituído pelo [ADR 004](architecture/004-cargos-e-permissoes.md) · **Data:** 2026-11-06

## Contexto
A Fase 2 do roadmap (`docs/inspiracao/lumehaus3d.md`, seção 7) define quem pode fazer o quê antes de criar contratos e projetos.

- O banco só tinha o papel `ADMIN`, e o `AdminGuard` não atendia a outros papéis.
- Quatro usuários estavam sem papel. Qualquer usuário logado podia alterar clientes, OS e catálogos.
- Situações e tags existiam no banco, mas não no seed. `INICIADO` e `EM ANDAMENTO` estavam cinza, e a tag `ATRASADO` tinha a cor inválida `C93F3F`.
- A regra de domínio não definia quem cria OS, quem desativa registros nem quem altera catálogos.

## Opções consideradas
1. **Um guard por papel ou grupo**: simples de ler, mas multiplica classes a cada papel novo.
2. **Guard genérico com `@Papeis(...)` e lista de papéis no código**: uma classe só e regra visível na rota. Mudar a matriz exige novo deploy.
3. **Permissões configuráveis em tabela (papel × ação)**: permite ajustar sem deploy, mas pede tela e modelo novos que o escritório não precisa agora.

## Decisão
Opção 2, alinhada ao KISS.

**Backend**
- `backend/src/auth/papeis.guard.ts` reúne `PAPEL`, os grupos `GESTAO`, `EXECUCAO_OS` e `TODOS_PAPEIS`, o `PapeisGuard` e o decorator `@Papeis(...)`, que aplica o guard e documenta o 403 no Swagger.
- O `PapeisGuard` consulta o banco a cada requisição, então um papel revogado vale na hora.
- O `AdminGuard` foi removido.

**Matriz**

| Recurso | Consultar | Criar e editar | Desativar |
| :--- | :--- | :--- | :--- |
| Cliente, PF, PJ, endereço e documento | Qualquer usuário logado | Todos os papéis | `ADMIN`, `SOCIO` |
| OS, serviço da OS e linha do tempo | Qualquer usuário logado | `ADMIN`, `SOCIO`, `ESTAGIARIO` | `ADMIN`, `SOCIO` |
| Tipo de serviço, associação, etapa e situação | Qualquer usuário logado | `ADMIN`, `SOCIO` | `ADMIN`, `SOCIO` |
| Usuário e configuração | Qualquer usuário logado | `ADMIN` | `ADMIN` |

`POST /auth/register` exige `ADMIN`. Usuário sem papel só consulta. `ARQUITETO` altera clientes e documentos, e só consulta OS e catálogos, por decisão do usuário. Isso diverge da regra 11 de `dominio.md` ("`ARQUITETO` executa e revisa OS").

**Papel novo:** `ESTAGIARIO`, pedido pelo usuário e fora da lista original. Altera clientes, documentos e OS, e não desativa registros. A revisão da OS segue com quem for o revisor (Fase 4).

**Dados**
- O seed cria papéis, situações e tags que faltarem e não altera os existentes, porque nome e cor são definidos pelo escritório. Cores novas: `INICIADO` `#90CAF9` e `EM ANDAMENTO` `#26C6DA`.
- Papéis dos usuários existentes e correções de cor foram aplicados uma vez neste banco, pelo Prisma Client, e não ficam no seed: `beth.rodrigues` e `rodrigo.santos` são `ADMIN`, `lenon` é `SOCIO` e `gabriela.rodrigues` é `ESTAGIARIO`.
- O seed localiza o admin inicial pelo `username`, não pelo e-mail. Com o e-mail, o seed falhava quando o `EMAIL_ADMIN` do `.env` não era o do admin já cadastrado.

**Desktop**
- `desktop/src/services/papeis.service.ts` tem `isAdmin`, `podeGerenciar`, `podeAlterarOs` e `podeAlterarCliente`, espelhando a matriz. `isAdmin` saiu de `configuracao.service.ts`.
- Menus, botões e modais escondem as ações sem permissão. Tabelas e modais recebem `onEditar` e `onDesativar` opcionais: sem o callback, o botão não aparece.

## Consequências
- `backend/src/auth/papeis.guard.spec.ts` confere a matriz rota a rota. Uma rota nova de escrita nesses controllers precisa constar no teste, com o papel certo.
- Mudar a matriz exige alterar o backend e `papeis.service.ts`, porque o desktop só esconde ações.
- O desktop lê o papel salvo no login. Quem já estava logado continua vendo a interface antiga até entrar de novo, mas o backend já aplica o papel novo.
- `Tag.nome` não é único no schema. Adicionar `@unique` faz o `prisma db push` pedir `--accept-data-loss`, então o seed usa `findFirst` e `create`. Sem a constraint, a API aceita tags com nomes repetidos.
- Não há tela para definir o papel de um usuário. Hoje isso é feito por `PUT /usuario/:id`, com `ADMIN`.
- `ADMINISTRATIVO`, `ARQUITETO` e `ESTAGIARIO` não têm rota de contratos ou projetos. As Fases 3 e 4 aplicam `GESTAO` a elas, conforme a regra de domínio.
- A permissão por registro (só o revisor conclui a OS) continua para a Fase 4.
