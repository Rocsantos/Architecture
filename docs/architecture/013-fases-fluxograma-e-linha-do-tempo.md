# ADR 013 — Fases, templates em fluxograma e linha do tempo do projeto

**Status:** Proposto · **Data:** 2026-11-19

## Contexto
A Fase 3 do `PLANO_EXECUÇÃO.md` pede que o projeto apareça como um fluxograma de cards, editado com arrastar e soltar, e que exista uma página de templates desses fluxogramas para cada tipo de serviço, com e sem os serviços associados. A cópia do template vira a linha do tempo do projeto, gerada depois da assinatura do contrato. Cada etapa da linha do tempo herda o tipo de serviço e a disposição do template, é editável por quem administra o projeto e pode receber ordens de serviço.

Antes, `Etapa` pertencia a um tipo de serviço e tinha só uma ordem. `LinhaDoTempo` era o checklist de cada OS (uma linha por etapa dos tipos da OS). O projeto nascia manualmente, com as OS sugeridas confirmadas pelo usuário (regras 2 e 3). No banco de desenvolvimento não havia nenhuma etapa ativa nem item de checklist.

Decisões do usuário durante a implementação:
- o editor usa a biblioteca **React Flow** (`@xyflow/react`);
- o projeto nasce **automaticamente na assinatura**, com a cópia dos templates e sem OS. As OS são criadas depois, por etapa;
- os tipos de serviço têm **fases**, e cada fase tem uma ou mais etapas. As fases são as **colunas** do fluxograma, e o pai acumula as etapas dos filhos nas fases respectivas;
- as fases ficam numa **tabela própria, como catálogo único do escritório**, e não num campo de `Etapa`;
- o projeto tem **um fluxograma só**: as etapas de todos os tipos marcados entram na coluna da fase delas, e cada card mostra o tipo de origem;
- **várias OS por etapa**; cada OS fica em no máximo uma etapa;
- quem tem **Editar em Projetos** edita o fluxograma do projeto;
- o fluxograma aparece no **detalhe do projeto** e num painel da **tela Início**;
- não há lista de tipos de serviço própria do projeto: a linha do tempo já guarda o tipo de cada etapa.

## Opções consideradas

**Editor**
1. **React Flow**: cards arrastáveis, setas entre cards, zoom e tema claro e escuro. Uma dependência a mais.
2. **Editor próprio em CSS e SVG**, como o Gantt do ADR 009: sem dependência, mas com arrastar, ligar e zoom escritos à mão.

**Fases**
1. **Campo de texto em `Etapa`**: simples, mas o pai acumula os filhos comparando textos, renomear exige mudar todas as etapas, e a ordem das colunas se repete em cada etapa.
2. **Tabela `Fase` por tipo de serviço**: um filho com quatro pais precisaria de uma fase diferente para cada pai.
3. **Tabela `Fase` como catálogo único**: pai e filho apontam para o mesmo registro, e a ordem da coluna fica num lugar só.

**Template**
1. **Tabela de template separada das etapas**: duplica a etapa.
2. **O template é a própria etapa**: a fase dá a coluna, a ordem dá a posição na coluna, e `EtapaConexao` guarda as setas.

## Decisão
React Flow, catálogo único de fases e o template formado pelas próprias etapas.

**Biblioteca:** `@xyflow/react` 12.12.1 (MIT), com versão fixa. Usa as variáveis de tema do `App.css` e o modo claro ou escuro do `ThemeProvider`.

**Banco** (`backend/prisma/schema/Projeto/Fase.prisma` e `Etapas.prisma`, migração `20261119120000_fases_fluxograma_linha_do_tempo`)

| Model | Mudança |
| :--- | :--- |
| `Fase` | novo catálogo: `nome` (único), `ordem` da coluna, `ativo` |
| `Etapa` | novo `faseId` (opcional no banco por causa de uma etapa antiga e inativa; a API exige). `ordem` passa a ser a posição na coluna da fase |
| `EtapaConexao` | nova: seta do template, de uma etapa para outra (pode ligar pai e filho) |
| `LinhaDoTempo` | deixa de ser o checklist da OS: passa a ser a etapa do projeto, com `projetoId`, `etapaId` de origem (opcional), `tipoServicoId`, `faseId`, `ordem`, `dataConclusao` (`DATE`) e `ativo`. Único por projeto e etapa de origem |
| `LinhaDoTempoConexao` | nova: seta da linha do tempo do projeto |
| `OrdemDeServico` | novo `linhaDoTempoId` opcional. Sai a relação do checklist |

A migração foi editada à mão para criar o projeto do contrato já assinado e ainda sem projeto, com o título do contrato e a linha do tempo vazia. No banco de desenvolvimento, era o contrato 12. As colunas obrigatórias novas de `LinhaDoTempo` entraram sem valor padrão porque a tabela estava vazia.

**Regras**
- **Regra 2:** ao registrar o PDF assinado da versão, a mesma transação marca o contrato como assinado e cria o projeto (`criarProjetoDoContrato`). Não existe mais `POST /projeto` nem a tela "Criar projeto".
- **Regra 3:** a sugestão de OS sai. As OS são criadas no projeto, opcionalmente numa etapa da linha do tempo.
- **Regra 4:** as etapas de todos os tipos marcados no contrato (pais e filhos) são copiadas para a linha do tempo do projeto, com fase, ordem e setas (`copiarTemplates`). A etapa que o projeto já tem, mesmo removida, não é copiada de novo.
- A OS só fica numa etapa ativa do mesmo projeto (400 se for de outro projeto, 404 se não existir).
- Etapa da linha do tempo com OS ativa não sai do fluxograma (409). Remover desativa a etapa e apaga as setas dela.
- Concluir a etapa grava a data de hoje (Brasília). O sistema não conclui sozinho, nem pelas OS.
- Gravar o fluxograma recebe a fase e a posição de cada card e todas as setas entre eles. As setas entre os cards enviados são substituídas; seta para o próprio card ou para card de fora responde 400.

**API**

| Rota | Permissão |
| :--- | :--- |
| `GET /fase`, `GET /fase/:id` | aberta a quem está logado |
| `POST`, `PUT`, `DELETE /fase` | `TIPO_SERVICO` criar, editar, excluir |
| `GET /etapa/fluxo?tipoServicoId=&comAssociados=` | aberta: fases, etapas e setas do template |
| `PUT /etapa/fluxo` | `TIPO_SERVICO` editar |
| `POST /etapa` e `PUT /etapa/:id` | passam a exigir e aceitar `faseId` |
| `GET /projeto/:projetoId/linha-do-tempo` | `PROJETO` ver |
| `POST /projeto/:projetoId/linha-do-tempo`, `POST .../templates`, `PUT .../fluxo`, `PUT .../:itemId`, `DELETE .../:itemId` | `PROJETO` editar |
| `POST /os`, `PUT /os/:id` | aceitam `linhaDoTempoId`; a OS traz `linhaDoTempo` |
| `POST /projeto`, `GET /projeto/sugestao/:contratoId`, `PUT /etapa/ordenar`, `POST /etapa/linha-do-tempo`, `GET /etapa/os/:osId`, `PUT /os/:id/checklist/:itemId` | removidas |

**Desktop**
- `Fluxograma` (`desktop/src/components/fluxograma/`): fases em colunas e cards na coluna da fase. No modo de edição, o card solto encaixa na coluna e na posição mais próximas, os pontos dos cards ligam setas e a tecla Delete apaga a seta selecionada. As mudanças ficam na tela até "Gravar".
- Fases dos Serviços (`/servicos/fases`): catálogo com a ordem das colunas.
- Fluxos dos Serviços (`/servicos/etapas`, antes "Etapas dos Serviços"): o template de cada tipo, com a opção de mostrar as etapas dos serviços associados.
- Detalhe do projeto: a linha do tempo, com "Trazer etapas dos templates" (para projetos criados antes dos templates), etapa feita à mão, conclusão, remoção e "Nova OS nesta etapa".
- Tela Início: painel só de leitura com o fluxograma de um projeto escolhido.
- Formulário da OS: escolha da etapa da linha do tempo. Aberto pelo card, já vem com a etapa, o título e o tipo de serviço dela.
- O checklist da OS saiu da ficha da OS, do Gantt e do Kanban, que passam a mostrar a etapa.

## Consequências
- `.claude/rules/dominio.md` precisa das regras 2, 3 e 4 novas e dos termos Fase e Linha do tempo (decisão do usuário: atualizar ao fim do plano).
- A Fase 4 pode abrir a OS como modal a partir do card da linha do tempo.
- Projetos criados antes deste ADR, inclusive os 12 do banco de desenvolvimento, começam com a linha do tempo vazia. Depois de montar os templates, use "Trazer etapas dos templates" no projeto.
- Mudar o template não muda os projetos já criados: a cópia é independente.
- A posição de um filho com vários pais é a mesma em todos os templates em que aparece, porque a ordem fica na própria etapa.
