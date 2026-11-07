# ADR 004 — Cargos e permissões por entidade

**Status:** Substituído em parte pelo [ADR 005](architecture/005-catalogo-de-permissoes-e-equipe.md), que move os booleanos para `CargoPermissao` · **Data:** 2026-11-06

## Contexto
O ADR 003 definiu papéis fixos, com a matriz de acesso no código. Cada ajuste exigia alterar o backend e o desktop, e cada papel novo somava mais combinações para manter. O usuário propôs que o ADMIN crie os cargos do escritório e marque, em um checklist, o que cada cargo pode fazer.

## Opções consideradas
1. **Manter os papéis no código (ADR 003)**: simples, mas não permite ajustar acessos sem deploy.
2. **`Cargo` com N `Permissao`, com entidade e quatro booleanos**: o ADMIN configura pela tela. Pede tabelas, endpoints e tela novos.
3. **Permissões por usuário, sem cargo**: flexível, mas repete a configuração para cada pessoa.

## Decisão
Opção 2.

**Banco** (`backend/prisma/schema/Pessoas/Cargo.prisma`)
- `Cargo`: `nome` único, `descricao` e `ativo`.
- `Permissao`: `cargoId`, `entidade`, `ver`, `criar`, `editar` e `excluir`, com `@@unique([cargoId, entidade])`. "Excluir" desativa o registro.
- `Usuario.cargoId` substitui `Usuario.permissaoId`. O formato antigo de `Permissao` deixou de existir.

**Entidades:** lista fixa em `ENTIDADE` (`backend/src/auth/permissao.guard.ts`), agrupada por assunto para evitar combinações que quebram o cadastro.

| Entidade | Inclui | Consulta |
| :--- | :--- | :--- |
| `CLIENTE` | PF, PJ e endereço | Exige `ver` |
| `OS` | Serviço da OS e linha do tempo | Exige `ver` |
| `DOCUMENTO` | | Exige `ver` |
| `USUARIO` | | Exige `ver`. `GET /usuario/resumo` é aberto |
| `CARGO` | | Exige `ver` |
| `TIPO_SERVICO` | Associações e etapas | Aberta |
| `SITUACAO` | | Aberta |
| `CONFIGURACAO` | | Aberta, porque o desktop precisa do caminho dos documentos |

A consulta aberta vale para qualquer usuário logado: são as listas auxiliares dos formulários.

**Verificação**
- `@RequerPermissao(ENTIDADE.X, 'acao', ...)` aplica o `PermissaoGuard` e documenta o 403. Com mais de uma ação, basta ter uma delas.
- O guard consulta o banco a cada requisição. Usuário sem cargo ou com cargo inativo recebe 403.
- PF, PJ e endereço aceitam `criar` ou `editar` na escrita, porque editar um cliente pode criar uma PJ ou um endereço.

**Cargo `ADMIN`**
- É fixo: tem todas as permissões, sem precisar de linhas em `Permissao`, e não pode ser editado nem desativado.
- Só `ADMIN` atribui esse cargo e só `ADMIN` altera ou deleta um usuário `ADMIN`. Sem isso, quem edita usuários poderia trocar a senha de um administrador.
- O sistema recusa remover o último usuário `ADMIN`.

**Cargos iniciais (seed)**

| Cargo | Clientes | OS | Documentos | Tipos de serviço | Situações |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SOCIO` | Ver, Criar, Editar, Excluir | Ver, Criar, Editar, Excluir | Ver, Criar, Editar, Excluir | Criar, Editar, Excluir | Criar, Editar, Excluir |
| `ARQUITETO` | Ver, Criar, Editar | Ver | Ver, Criar, Editar | | |
| `ADMINISTRATIVO` | Ver, Criar, Editar | Ver | Ver, Criar, Editar | | |
| `ESTAGIARIO` | Ver, Criar, Editar | Ver, Criar, Editar | Ver, Criar, Editar | | |

Depois de criados, o seed não altera cargos nem linhas existentes, para preservar o que o ADMIN configurou. Ele só acrescenta linhas que faltarem. `USUARIO`, `CARGO` e `CONFIGURACAO` ficam só com o `ADMIN` até que ele delegue.

**API:** `GET`, `POST`, `PUT` e `DELETE /cargo` respondem em `ResponseDTO`. `GET /auth/me` devolve o usuário logado com o cargo atual. `BuscarTodos` de cargo filtra por `nome` e só traz ativos.

**Desktop**
- `permissoes.service.ts` tem `pode(user, entidade, acao)` e as linhas do checklist (`ENTIDADES`). Menus, botões e modais usam `pode`.
- A tela `Cargos` (`desktop/src/pages/cargo/`) lista os cargos, abre o formulário com o checklist e atribui o cargo de cada usuário.
- Ao abrir o app, o `AuthProvider` chama `/auth/me`, então um cargo alterado vale sem novo login.

**Migração:** feita em etapas, para não perder o vínculo. Primeiro foram criados `Cargo` e `cargoId`, com os papéis copiados para cargos de mesmo nome. Depois, com autorização do usuário, as linhas antigas foram apagadas e o schema final foi aplicado com `--accept-data-loss`.

## Consequências
- Entidade nova (como `Contrato`, na Fase 3) entra em `ENTIDADE`, em `ENTIDADES` no desktop, no seed e em `permissao.guard.spec.ts`.
- Permissão marcada em `USUARIO` ou `CARGO` é uma delegação ampla: quem edita `CARGO` pode ampliar as próprias permissões, e a tela avisa disso. O cargo `ADMIN` continua protegido.
- Para criar uma OS, o cargo precisa de `ver` em `CLIENTE`, porque o formulário busca o cliente. A tela avisa, mas o sistema não impõe a dependência.
- O projeto não tem pasta `prisma/migrations`, e o `docker-compose.prod.yml` usa `migrate deploy`. Outro banco precisa de um caminho próprio de migração: copiar os papéis para cargos antes de remover a coluna antiga.
- `dominio.md` foi atualizado: `ARQUITETO` só consulta OS. A regra 7 continua dizendo que o revisor conclui a OS, e a Fase 4 precisa definir o que acontece quando o revisor não tem `editar` em `OS`. A validação por registro segue separada do cargo.
- As rotas dos controllers antigos seguem sem `ResponseDTO`, como registrado no ADR 002.
