# ADR 009 — Visões da linha do tempo e tags das OS

**Status:** Proposto · **Data:** 2026-11-10

## Contexto
A Fase 5 do roadmap (`docs/inspiracao/lumehaus3d.md`, seção 7) pede quatro visões das OS: **Gantt do projeto**, **linha do tempo por usuário** cruzando projetos, **painel de prazos** e **Kanban por situação**. Todas têm **filtros por situação e tags**. As regras de `dominio.md` que valem aqui:

- as datas de início e prazo são manuais, e o sistema não calcula prazos (regra 5);
- o status vem só da situação, e nenhuma rotina marca uma OS como atrasada (regra 6);
- só o revisor conclui, a partir de Em revisão, e a devolução para Em andamento exige ressalva (regra 7).

O que já existia: `dataInicio`, `dataPrazo`, a categoria da situação e o histórico (ADR 008). Os models `Tag` e `OSTag` e o seed das tags também já existiam, mas sem endpoint, sem tela e fora da resposta da OS.

## Opções consideradas

**Componente de Gantt**
1. **frappe-gantt**: SVG com zoom e arrastar. Traz CSS próprio, que teria de ser reescrito para o tema escuro, e o arrastar precisaria ser desligado, porque as datas mudam só no formulário.
2. **gantt-task-react**: componente React pronto, mas sem manutenção desde 2022 e preso ao React 18. O app usa React 19.
3. **Componente próprio em CSS**: barras posicionadas por `left` e `width`, no design system do `App.css`. Não traz dependência, e `desktop.estilo.md` já prevê o estilo dinâmico da barra.

**Endpoint das visões**
1. **Rota nova `GET /os/linha-do-tempo`**: devolveria a mesma OS de `GET /os`, com outros filtros.
2. **Filtros novos no próprio `GET /os`**: uma rota só para a lista e para as visões.

**Quem marca tags numa OS:** só quem tem Editar em OS, ou a mesma regra por registro da situação e do checklist (responsável, revisor ou Editar em OS).

## Decisão
O usuário escolheu o **Gantt próprio**, a **entidade `TAG` com a regra por registro** para marcar tags, o **painel na tela Início com os próximos 7 dias** e os filtros abaixo. Para não duplicar a resposta, os filtros entraram no **próprio `GET /os`**.

**Banco:** sem migração. `Tag` e `OSTag` já existiam. O seed ganha a entidade `TAG` no catálogo de permissões, e o `SOCIO` recebe Criar, Editar e Excluir.

**Filtros de `GET /os`** (`filtroDaOS` em `ordemDeServico.service.ts`). Os critérios se somam. Dentro de uma lista, basta um dos valores.

| Parâmetro | Regra |
| :--- | :--- |
| `projetoId`, `clienteId` | OS do projeto ou do cliente |
| `usuarioId` + `papel` | Responsável ou revisor. `papel=responsavel` ou `papel=revisor` restringe a um dos dois |
| `situacaoId` | Lista (`1,2` ou repetido) |
| `categoria` | Códigos de `CategoriaSituacao` (`EM_ANDAMENTO,EM_REVISAO`) |
| `tagId` | OS com pelo menos uma das tags ativas |
| `abertas=true` | Fora da categoria Concluída, incluindo as OS sem situação |
| `de`, `ate` | `AAAA-MM-DD`. A faixa início → prazo da OS cruza o período. OS sem início conta só o dia do prazo. Período invertido devolve 400 |

As listas e as datas passam pelos pipes de `backend/src/utils/consulta.ts`. A ordem é prazo e depois id.

**API nova** (respostas em `ResponseDTO`)

| Rota | Permissão |
| :--- | :--- |
| `GET /tag` (filtro `nome`), `GET /tag/:id` | Aberta a quem está logado |
| `POST /tag`, `PUT /tag/:id`, `DELETE /tag/:id` | `TAG` criar, editar, excluir |
| `PUT /os/:id/tags` (`{ tagIds }`, a lista substitui as tags) | `OS` ver, mais a regra por registro |
| `GET /os/prazos` (mesmos filtros, sem período) | `OS` ver |

- **Tag:** o nome não é único no schema, então a service garante (409). Cadastrar o nome de uma tag desativada a reativa com a cor nova. Desativar não apaga o vínculo `OSTag`: a tag some das OS e volta se for reativada.
- **Painel de prazos:** conta só OS abertas. Os grupos são prazo vencido (antes de hoje), vence hoje e próximos 7 dias (de amanhã a hoje + 7). Cada grupo traz o total e as 20 primeiras OS pelo prazo. O painel também devolve o total das OS ativas por categoria e as sem situação. "Hoje" é a data de Brasília (`hojeNoEscritorio`). O atraso é só um cálculo pela data: a situação não muda (regra 6).

**Desktop**

| Tela | O que faz |
| :--- | :--- |
| **Início** | Painel de prazos no lugar dos números fictícios. Alterna entre "Minhas OS" e "Todas" e filtra por situação e tags. Saíram os cartões falsos de "System Tray" e de projetos recentes. |
| **Projeto** | Seção **Cronograma** com o Gantt das OS do projeto. Os filtros de situação e tags rodam no navegador, porque as OS já vêm carregadas. Um botão abre o **Kanban do projeto**. |
| **Linha do Tempo** (menu Serviços) | Gantt agrupado por projeto, com usuário (padrão: quem está logado), papel, situação, tags e período (padrão: 14 dias para trás e 60 para a frente). |
| **Kanban** (menu Serviços) | Uma coluna por situação ativa, na ordem das categorias. Filtra por projeto, usuário, situação e tags, e pode mostrar as concluídas. Arrastar um cartão chama `PUT /os/:id/situacao`. Durante o arrasto, as colunas proibidas por `situacoesPermitidas` (`os.situacao.ts`) ficam apagadas. A devolução de Em revisão para Em andamento abre o pedido de ressalva. Só arrasta quem participa da OS. |
| **Tags das OS** (menu Serviços) | Lista com busca pelo nome, cadastro com seletor de cor e desativação com confirmação. |
| **Ficha da OS** | Bloco de tags, editável por quem participa da OS. A tabela de OS mostra as tags, e a lista ganhou o filtro de tag. |

- **Gantt** (`GanttOs.tsx` e `gantt.ts`): escalas de dias, semanas e meses. A barra vai do início ao prazo, na cor da situação, com o progresso do checklist embaixo (o checklist saiu no [ADR 013](architecture/013-fases-fluxograma-e-linha-do-tempo.md)). A OS sem início vira um marco (◆). O prazo vencido de uma OS aberta ganha contorno vermelho, e uma linha vermelha marca hoje. É só leitura: clicar abre a ficha.
- As cores do banco (situação e tag) entram por variável CSS e só pintam fundo, borda e marcador. O texto usa a cor do tema e fica legível em qualquer cor cadastrada.
- As visões buscam todas as páginas de `GET /os` em lotes de 100, até 500 OS (`osBuscarParaVisao`). Acima disso, a tela avisa e pede filtros mais estreitos.
- `tauri.conf.json`: `dragDropEnabled: false` na janela. No Windows, o arrastar de arquivos do Tauri bloqueia o arrastar e soltar do HTML5 usado no Kanban. Nenhuma tela usa o soltar de arquivos do Tauri.

## Consequências
- Depois do deploy, rode o seed para criar a entidade `TAG` e dar ao `SOCIO` as permissões dela. Sem o seed, só o `ADMIN` gerencia tags. Marcar tags numa OS funciona sem o seed.
```bash
docker-compose exec arch-backend npx prisma db seed
```
- `GET /os?situacaoId=` passou a aceitar uma lista. Um valor único continua válido.
- Se uma tela precisar soltar arquivos do sistema na janela, `dragDropEnabled` tem de voltar a `true`, e o Kanban vai precisar de outra forma de mover cartões. A ficha da OS continua mudando a situação sem arrastar.
- O limite de 500 OS por visão e o de 20 OS por grupo do painel são constantes (`LIMITE_VISOES` e `LIMITE_PAINEL`). Se o escritório crescer, pagine as visões ou aumente os limites.
- O Gantt não tem dependências entre OS nem dias úteis. Ambos estão registrados como futuro no roadmap.
- A categoria `ATRASADA` continua sem uso automático. O "prazo vencido" do painel, do Gantt e do Kanban é só visual.
- A regra "quem participa da OS marca as tags dela" é nova e foi proposta para o `dominio.md`.
