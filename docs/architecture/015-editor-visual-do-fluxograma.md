# ADR 015 — Editor visual do fluxograma

**Status:** Proposto · **Data:** 2026-11-19

## Contexto
O ADR 013 criou os templates do fluxograma em "Fluxos dos Serviços": as fases são as colunas, as etapas são os cards, e o editor do React Flow move cards e liga setas. Mesmo assim, montar um template dependia de outras telas. Era preciso cadastrar as fases antes em "Fases dos Serviços" (sem fases, a tela só mostrava "Cadastre as fases primeiro"). Cada etapa era criada e editada numa modal, com a fase escolhida numa lista. E o quadro mostrava só as fases que já tinham etapa.

O usuário pediu que montar o fluxograma, inclusive na criação, use mais ferramentas visuais. Ao escolher um tipo de serviço, como "Projeto de Arquitetura Básico", deve aparecer um quadro em branco que já tem a "Fase 1" como primeira coluna. A coluna pode ser renomeada, e um clique cria e descreve os cards das etapas.

Decisões do usuário:
- renomear a coluna **muda a fase em todos os tipos de serviço**: o nome é do catálogo único de fases (ADR 013);
- o quadro mostra **todas as fases do catálogo**, vazias ou não, na mesma ordem em todos os quadros.

## Opções consideradas

**Nome da coluna**
1. **Nome da fase no catálogo**: renomear muda em todos os quadros e projetos. Mantém o catálogo único do ADR 013.
2. **Apelido da fase por tipo de serviço**: cada quadro com o seu nome. Exige uma tabela nova e quebra o acúmulo das etapas dos filhos na coluna do pai.

**Gravação**
1. **Tudo fica na tela até "Gravar"**: criar uma etapa exige o id do banco para ligar setas, e gravar tudo junto mistura criação e posição.
2. **Fases e cards gravam na hora; posições e setas, em "Gravar"**: o que é criado ou descrito entra no banco e só atualiza aquele card ou coluna, sem descartar o que foi arrastado e ainda não gravado.

## Decisão
Opção 1 no nome da coluna e opção 2 na gravação. Não há mudança de banco nem de API: o quadro usa as rotas de fase e de etapa do ADR 013.

**Quadro de "Fluxos dos Serviços"** (`desktop/src/pages/etapa/ListarEtapa.tsx`)
- Todas as fases ativas do catálogo viram colunas, e as desativadas que ainda têm etapa continuam aparecendo.
- **Catálogo vazio:** ao abrir o quadro, quem tem **Criar em Tipos de Serviço** já recebe a fase "Fase 1" (`POST /fase`). Quem não tem vê um aviso.
- **Renomear coluna:** ✎ ou clique duplo no título (`PUT /fase/:id`), com **Editar em Tipos de Serviço**. O aviso lembra que o nome muda em todos os tipos de serviço e projetos.
- **Nova fase:** coluna "+ Nova fase" no fim do quadro, com o nome sugerido "Fase N" (`POST /fase`), com **Criar em Tipos de Serviço**.
- **Nova etapa:** "+ Etapa" no pé de cada coluna abre o formulário no próprio quadro, com título, descrição e, se o quadro mostra os serviços associados, o tipo de serviço (`POST /etapa`). Depois de gravar, o formulário fica aberto para o próximo card.
- **Descrever a etapa:** clicar no card abre o mesmo formulário no lugar do card (`PUT /etapa/:id`), com **Editar em Tipos de Serviço**. A lixeira pede confirmação e desativa a etapa (`DELETE /etapa/:id`), com **Excluir em Tipos de Serviço**.
- A ordem das colunas continua em "Fases dos Serviços", acessível pelo botão "Ordem das fases".
- A modal de etapa do template (`EtapaModal`) foi removida.

**Linha do tempo do projeto** (`LinhaDoTempoProjeto.tsx`)
- Com **Editar em Projetos**, o quadro aparece mesmo sem etapas, e "+ Etapa" no pé da coluna cria a etapa feita à mão (`POST /projeto/:projetoId/linha-do-tempo`). O tipo sugerido é o primeiro do projeto.
- O clique no card continua abrindo a modal da etapa, com conclusão, remoção e OS. A modal deixou de criar etapas.
- As fases não são renomeadas nem criadas no projeto: o catálogo é de quem edita Tipos de Serviço.

**Componente** (`desktop/src/components/fluxograma/Fluxograma.tsx`)
- A prop `edicao` recebe as ferramentas que a tela libera pela permissão: `renomearFase`, `novaFase`, `novoCard`, `editarCard` e `excluirCard`. Sem ela, o quadro funciona como no ADR 013.
- A prop `todasAsFases` mostra todas as colunas do catálogo; o padrão continua sendo só no modo de edição.
- Os campos usam as classes `nodrag`, `nopan` e `nowheel` do React Flow, para digitar sem arrastar o card nem mover o quadro.

## Consequências
- Renomear uma fase pelo quadro muda o nome nos templates e nos projetos já criados, porque a linha do tempo aponta para a mesma fase.
- A primeira pessoa com permissão que abrir "Fluxos dos Serviços" com o catálogo vazio cria a "Fase 1" no banco.
- Com muitas fases, o quadro fica largo: o zoom e o arrasto do React Flow continuam valendo.
- O seed não cria fases: a "Fase 1" nasce no uso, e o escritório renomeia.
