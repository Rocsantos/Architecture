# ADR 005 — Catálogo de permissões e tela de equipe

**Status:** Proposto · **Data:** 2026-11-06

## Contexto
No ADR 004, cada linha de `Permissao` guardava o cargo, a entidade e os booleanos. Com isso, nome e descrição da entidade ficavam no código do desktop. O usuário pediu que `Permissao` seja uma lista prévia, e que os booleanos fiquem numa tabela `CargoPermissao`. Ao criar um cargo, o ADMIN só marca o checklist dessa lista.

O usuário também pediu uma opção para criar cargo em Configurações e uma opção "Equipe" na navbar, onde o ADMIN cria, edita e exclui usuários e escolhe o cargo de cada um.

## Opções consideradas
1. **Manter os booleanos em `Permissao`**: sem migração, mas repete a entidade em cada cargo e deixa a descrição fora do banco.
2. **`Permissao` como catálogo e `CargoPermissao` como ligação**: cada entidade existe uma vez, com nome e descrição, e o checklist vem do banco.

Para a exclusão de usuário:

1. **Apagar o registro**: simples, mas falha para quem tem OS, porque `responsavelId` e `revisorId` são obrigatórios. É o caso de quem sai do escritório.
2. **Desativar com `Usuario.ativo`**: segue a regra de soft delete de `backend.prisma.md` e o combinado de que "Excluir" significa desativar, e preserva o histórico.

## Decisão
Opção 2 nos dois casos.

**Banco** (`backend/prisma/schema/Pessoas/`)
- `Permissao`: `entidade` única, `nome` e `descricao`. É populada pelo seed e não tem endpoint de escrita.
- `CargoPermissao`: `cargoId`, `permissaoId`, `ver`, `criar`, `editar` e `excluir`, com `@@unique([cargoId, permissaoId])`.
- `Usuario.ativo`, com padrão verdadeiro.

**Cargos**
- `GET /cargo/permissoes` devolve o catálogo completo, sem paginação, porque é uma lista fixa e pequena. Exige `ver`, `criar` ou `editar` em `CARGO`.
- `POST` e `PUT /cargo` recebem `permissoes: [{ permissaoId, ver, criar, editar, excluir }]`. Um `permissaoId` fora do catálogo responde 404.
- O seed mantém nome e descrição do catálogo atualizados, e continua sem alterar o que o ADMIN marcou nos cargos.
- `ACOES_LIMITADAS` (`desktop/src/services/permissoes.service.ts`) indica as ações que não se aplicam a cada entidade, mostradas com um traço no checklist.

**Usuários**
- `DELETE /usuario/:id` desativa o usuário. `PUT /usuario/:id/reativar` desfaz, e exige `editar` em `USUARIO`.
- O acesso é bloqueado na hora: o login recusa o usuário, e o `JwtStrategy` responde 401 mesmo com o token ainda válido. Isso soma uma consulta ao banco por requisição.
- `GET /usuario/resumo` traz só usuários ativos. `GET /usuario` traz todos, para a tela Equipe poder reativar.
- Ninguém desativa o próprio usuário. O último `ADMIN` ativo não pode ser removido.
- E-mail e nome de usuário de quem foi desativado continuam reservados. O erro 409 orienta a reativar.

**Desktop**
- A tela **Equipe** (`desktop/src/pages/equipe/`) entra na navbar para quem tem `ver` em `USUARIO`. Ela lista usuários, cria, edita, desativa, reativa e troca o cargo direto na tabela.
- `ConfiguracoesModal` ganha a seção "Cargos e Permissões", com "+ Criar Cargo" e "Gerenciar Cargos". O item "Cargos" saiu da navbar, para não haver duas entradas.
- `usuarios.service.ts` concentra as chamadas de usuário e limpa o cache da lista usada nos formulários de OS.

**Migração:** as 14 linhas antigas de `Permissao` eram iguais ao seed. Com autorização do usuário, foram apagadas, o schema foi aplicado com `--accept-data-loss` e o seed as recriou em `CargoPermissao`. O resultado foi conferido contra a lista anterior.

## Consequências
- Entidade nova (como `Contrato`, na Fase 3) entra em `ENTIDADE`, no catálogo do seed e em `permissao.guard.spec.ts`, e no tipo `Entidade` do desktop. O checklist mostra a linha sem mudar a tela.
- Numa OS antiga, um responsável ou revisor desativado não aparece na lista do formulário, porque ela só traz ativos. O vínculo continua gravado, mas o campo fica sem seleção visível até alguém escolher outro usuário.
- O banco de produção precisa da mesma migração. Como o projeto não tem `prisma/migrations`, o caminho ainda precisa ser definido.
- Uma troca de cargo vale na hora na API. No desktop, os botões só atualizam quando o app é reaberto.
