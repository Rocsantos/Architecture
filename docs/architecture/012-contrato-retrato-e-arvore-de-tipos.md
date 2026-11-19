# ADR 012 — Retrato do cadastro no selo e checklist de tipos em árvore

**Status:** Proposto · **Data:** 2026-11-18

## Contexto
A Fase 2 do `PLANO_EXECUÇÃO.md` pede que o contrato guarde dados redundantes de cliente, imóvel e tipos de serviço, para continuar histórico se o cadastro mudar ou for excluído. Pede também que os tipos contratados venham de um checklist em árvore, com os filhos agrupados pelo tipo pai, definidos desde a criação do contrato.

Antes, o contrato guardava só os tipos marcados, sempre pais ou tipos sem filhos. A sugestão de OS (regra 3) expandia cada pai em todos os filhos ativos. A versão selada guardava o texto mesclado, mas os dados estruturados vinham sempre do cadastro atual.

No catálogo atual, a árvore tem um nível: nenhum pai é filho de outro tipo. Vários filhos têm mais de um pai; "Serviço de Regularização na Receita", por exemplo, está em quatro grupos.

Decisões do usuário durante a implementação:
- no checklist, **pai e filhos são marcáveis**: marcar o pai marca todos os filhos, e cada filho pode ser desmarcado;
- a cópia dos dados é feita **a cada versão selada**. O contrato em rascunho mostra o cadastro atual;
- entram na cópia: **contratante**, **representante legal**, **imóvel** e **proprietário do imóvel**, além do título e da descrição dos tipos;
- a cópia dos tipos para o projeto, editável sem mexer no contrato, fica para a **Fase 3**.

## Opções consideradas

**Onde guardar a cópia**
1. **Colunas no `Contrato`**: o rascunho muda a cada edição, e a cópia teria de ser refeita ou ficaria velha antes da assinatura.
2. **Colunas na versão e no aditivo**: cerca de 25 colunas repetidas em dois models.
3. **Tabela `RetratoContrato`**, apontada pela versão ou pelo aditivo, com os tipos em `RetratoTipoServico`: um formato só, gravado na transação do selo.
4. **Coluna JSON**: simples, mas foge do padrão do projeto, que modela tudo em tabelas.

**Filho com vários pais**
1. **Guardar o par pai e filho**: o mesmo serviço apareceria duas vezes no contrato e viraria duas OS.
2. **Guardar o tipo uma vez**: marcado num grupo, aparece marcado em todos. Para o texto e o retrato, o filho fica sob o primeiro pai marcado pelo título.

## Decisão
Opção 3 para a cópia e opção 2 para o filho com vários pais.

**Banco** (`backend/prisma/schema/Contrato/RetratoContrato.prisma`, migração `20261118200000_contrato_retrato_arvore`)

| Model | Mudança |
| :--- | :--- |
| `RetratoContrato` | novo: contratante (nome ou razão social, CPF ou CNPJ, RG, estado civil, e-mail, telefone), representante (nome, CPF, RG, cargo), imóvel (endereço, tipo, área total e útil) e proprietário (nome, CPF ou CNPJ, canal, contato) |
| `RetratoTipoServico` | novo: título, descrição, `grupo` (título do pai marcado) e `ordem` na árvore, com o `tipoServicoId` de origem |
| `VersaoContrato`, `AditivoContrato` | novo `retratoId`, único e opcional |
| `ContratoTipoServico` | passa a guardar pais e filhos marcados |

A migração foi editada à mão: cada contrato existente recebe os **filhos ativos dos pais já marcados**, porque antes marcar o pai valia por todos os filhos. Assim, a sugestão de OS dos contratos antigos não muda. No banco de desenvolvimento, os 12 contratos foram completados.

Versões e aditivos selados antes deste ADR ficam **sem retrato**: o cadastro atual pode já ser outro, e copiá-lo agora inventaria um passado. Para eles, o texto selado continua sendo o registro.

**Regras**
- `agruparTiposMarcados` (`backend/src/projeto/tipoServico/arvoreTipos.ts`) ordena os tipos marcados como no checklist: cada tipo sem pai marcado, seguido dos filhos marcados. Um filho com vários pais marcados fica sob o primeiro pelo título.
- **Regra 3**: o projeto sugere uma OS para cada tipo marcado, menos os pais que têm algum filho marcado, que só agrupam. Pai marcado sem filho marcado e filho marcado sem o pai sugerem eles mesmos (`tiposQueViramOs`).
  > Substituída pelo [ADR 013](architecture/013-fases-fluxograma-e-linha-do-tempo.md): o projeto nasce na assinatura com a linha do tempo dos templates, sem OS sugeridas.
- Ao selar versão ou aditivo, a service grava o retrato na mesma transação (`backend/src/contrato/retrato.ts`). O retrato não muda depois.
- O campo de mesclagem `{{contrato.servicos}}` agrupa os filhos: "Arquitetura Residencial (Projeto Básico e 3D) e Projeto Elétrico".

**API**

| Rota | Mudança |
| :--- | :--- |
| `POST /contrato/:id/versao`, `POST /contrato/:id/aditivo` | gravam o retrato e o devolvem em `retrato` |
| `GET /contrato/:id` | versões e aditivos trazem `retrato` com os tipos na ordem da árvore |
| `GET /contrato`, `GET /contrato/:id`, `GET /projeto` | cada tipo traz `referentes` (os pais no catálogo), para a tela agrupar |
| `GET /projeto/sugestao/:contratoId` | segue a regra 3 nova |

**Desktop**
- O catálogo de tipos (`tiposServicoListar`) traz os filhos de cada tipo.
- Contrato: checklist em árvore (`ChecklistTiposServico`). O pai mostra quantos filhos estão marcados e fica em estado intermediário se só alguns estão marcados. Ao desmarcar o pai, continua marcado o filho que também está sob outro pai marcado.
- Contratos e projetos mostram os serviços agrupados (`ServicosContratados`): nas tabelas, o pai com a quantidade de filhos; nos detalhes, o pai e a lista dos filhos.
- A modal do texto selado mostra o retrato: contratante, imóvel, proprietário e serviços como estavam no selo.

## Consequências
- `.claude/rules/dominio.md` precisa da regra 3 nova e do retrato no glossário. A proposta de texto está no relato da Fase 2.
- Na Fase 3, a cópia dos tipos para o projeto pode partir de `ContratoTipoServico` e de `agruparTiposMarcados`.
- O retrato guarda o canal do proprietário pelo nome, e não pelo id, para não depender da tabela de apoio.
- Contratos antigos agora listam os filhos ao gerar uma nova versão ou um aditivo. A versão assinada não muda.
