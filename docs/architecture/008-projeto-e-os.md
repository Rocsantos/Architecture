# ADR 008 — Projeto, OS sugeridas, checklist e regra do revisor

**Status:** Proposto · **Data:** 2026-11-09

## Contexto
A Fase 4 do roadmap (`docs/inspiracao/lumehaus3d.md`, seção 7) liga o contrato assinado ao trabalho do escritório. As regras de `dominio.md` que valem aqui:

- o projeto só nasce de contrato com versão assinada, e um contrato tem no máximo um projeto (regra 2);
- ao criar o projeto, o sistema sugere uma OS por tipo filho de cada tipo do contrato, e nada é gravado sem confirmação (regra 3);
- as etapas do tipo de serviço viram o checklist da OS, em `LinhaDoTempo` (regra 4);
- início e prazo são preenchidos à mão (regra 5);
- o status vem só da situação, e o sistema não muda a situação sozinho (regra 6);
- só o revisor conclui, a partir de Em revisão, e pode devolver com ressalva (regra 7).

Achados no banco de desenvolvimento: nenhuma OS, nenhuma etapa cadastrada e nenhuma tela para cadastrar etapas. As 5 situações não tinham categoria, e nenhuma servia como "em revisão".

## Opções consideradas

**OS fora de projeto**
1. **Projeto opcional**: mantém a OS avulsa, mas deixa dois caminhos para o mesmo trabalho.
2. **OS só dentro de projeto**: toda OS nova tem projeto, e cliente e imóvel vêm do contrato. A coluna fica opcional só para OS antigas.

**Quem muda a situação e o checklist**
1. **Só quem tem Editar em OS**: simples, mas um revisor com cargo `ARQUITETO` (só Ver em OS) não conseguiria concluir.
2. **Responsável, revisor ou Editar em OS**: a rota exige Ver em OS, e a service confere o vínculo do usuário com a OS.

**Categoria da situação:** tabela de apoio `CategoriaSituacao`, como pede `backend.prisma.md`, em vez de enum.

## Decisão
Opção 2 nos dois casos, escolhidas pelo usuário.

**Banco** (migração `20261109190000_projetos_e_situacoes`, escrita à mão)

| Mudança | Detalhe |
| :--- | :--- |
| `Projeto` | `contratoId` único, `titulo`, `observacao`, `ativo` |
| `OrdemDeServico` | `projetoId` (opcional só para OS antiga) e `dataInicio` (`DATE`) |
| `CategoriaSituacao` | `A_FAZER`, `EM_ANDAMENTO`, `EM_REVISAO`, `CONCLUIDA`, `ATRASADA`, inseridas pela migração e mantidas pelo seed |
| `Situacao.categoriaId` | Obrigatória. A migração classifica as existentes pelo nome; as demais ficam em A fazer |
| `HistoricoSituacaoOS` | Situação anterior e nova, usuário, ressalva e data de cada mudança |
| `Etapa.ordem` | Posição no checklist. As etapas existentes ficam na ordem de criação |
| `LinhaDoTempo` | Único por `ordemDeServicoId` + `etapaId` |

Classificação das situações, decidida pelo usuário: A fazer (EM NEGOCIAÇÃO, INICIADO), Em andamento (EM ANDAMENTO), Em revisão (EM REVISÃO, nova no seed) e Concluída (FINALIZADO, ENTREGUE).

**Regras na service**
- `POST /projeto` só aceita contrato `ASSINADO` e sem projeto (409). Projeto e OS confirmadas nascem numa transação.
- Sugestão: uma OS por tipo filho ativo de cada tipo do contrato. **Tipo sem filhos sugere uma OS dele mesmo**, por decisão do usuário. Um filho comum a dois tipos aparece uma vez.
  > Alterada pelo [ADR 012](architecture/012-contrato-retrato-e-arvore-de-tipos.md): o contrato passou a guardar os filhos marcados, e a sugestão sai deles.
  > Substituída pelo [ADR 013](architecture/013-fases-fluxograma-e-linha-do-tempo.md): o projeto nasce na assinatura, sem OS sugeridas.
- `POST /os` exige `projetoId`. Cliente e imóvel vêm do contrato e não mudam na edição. Uma OS antiga, sem projeto, pode entrar num projeto pelo `PUT /os/:id`.
- O checklist é criado das etapas ativas dos tipos de serviço da OS, no cadastro e a cada edição. Itens não são apagados: o de um serviço removido fica no histórico.
  > Substituído pelo [ADR 013](architecture/013-fases-fluxograma-e-linha-do-tempo.md): `LinhaDoTempo` passou a ser a linha do tempo do projeto, e a OS fica numa etapa dela.
- `PUT /os/:id` recusa mudar a situação (400). A mudança passa por `PUT /os/:id/situacao`:
  - responsável, revisor ou quem tem Editar em OS pode mudar;
  - só o revisor leva para Concluída, e só a partir de Em revisão. Nem o ADMIN conclui no lugar dele;
  - **só o revisor reabre uma OS concluída** (decisão desta fase, ver Consequências);
  - de Em revisão para Em andamento, a ressalva é obrigatória;
  - ao concluir, `dataFinalizacao` recebe a data de hoje, se estiver vazia. Ao reabrir, é limpa.
- A OS não nasce numa situação Concluída.
- A data de início não pode ser depois do prazo. Fora isso, as datas são livres (regra 5).
- Projeto com OS ativas não é desativado (409).

**API** (respostas em `ResponseDTO`)

| Rota | Permissão |
| :--- | :--- |
| `GET /projeto` (filtros `clienteId`, `titulo`, `usuarioId`, `tipoServicoId`), `GET /projeto/:id` | `PROJETO` ver |
| `GET /projeto/sugestao/:contratoId`, `POST /projeto` | `PROJETO` criar |
| `PUT /projeto/:id`, `DELETE /projeto/:id` | `PROJETO` editar, excluir |
| `PUT /os/:id/situacao`, `PUT /os/:id/checklist/:itemId` | `OS` ver, mais a regra por registro |
| `GET /situacao/categorias` | Aberta |
| `GET /etapa` (filtros `tipoServicoId`, `titulo`) | Aberta |
| `PUT /etapa/ordenar` | `TIPO_SERVICO` editar |

O filtro `usuarioId` traz os projetos com alguma OS ativa em que o usuário é responsável ou revisor. Os controllers de OS, situação e etapa passaram a responder em `ResponseDTO`, e o helper `responder` (`backend/src/utils/responder.ts`) é usado nos controllers novos e nos tocados. A consulta do cargo saiu do guard para `cargoPermite`, usada também pela regra por registro.

**Permissões no seed:** `SOCIO` tem tudo em projetos. `ADMINISTRATIVO` vê, cria e edita projetos. `ARQUITETO` e `ESTAGIARIO` consultam. Criar o projeto cria as OS confirmadas com a permissão de `PROJETO`. Uma OS avulsa no projeto exige Criar em `OS`.

**Desktop**
- Contrato assinado: **Criar projeto** abre a lista editável de OS sugeridas (título, tipo, responsável, revisor, situação inicial, início e prazo). "Copiar equipe e datas da 1ª" preenche as demais. Contrato com projeto mostra **Abrir projeto**.
- **Projetos** (menu Serviços): lista com os 4 filtros e tela do projeto com as OS. "+ Nova OS" fica na tela do projeto, em `/projetos/:projetoId/os/cadastrar`.
- Formulário de OS: o card do projeto substitui a escolha de cliente. Ganha a data de início. A situação só é escolhida no cadastro.
- Ficha da OS: situação com as opções permitidas ao usuário, ressalva quando exigida, histórico, e checklist marcável com a barra de progresso.
- **Etapas dos Serviços** (menu Serviços): etapas por tipo, com criar, editar, subir, descer e desativar.

## Consequências
- Depois do deploy, rodar o seed para criar a situação EM REVISÃO e as permissões de `PROJETO`. Sem uma situação Em revisão, nenhuma OS pode ser concluída.
```bash
docker-compose exec arch-backend npx prisma db seed
```
- A migração cria o índice único do checklist. Num banco antigo com itens repetidos em `LinhaDoTempo`, ela falha: apague as repetições antes.
- "Só o revisor reabre uma OS concluída" é uma regra nova, proposta para entrar no `dominio.md`.
- Se o revisor sair do escritório, quem tem Editar em OS troca o revisor no formulário, e o novo revisor conclui.
- Etapa nova aparece nas OS existentes só na próxima edição delas. Etapa desativada continua nos checklists já criados.
- A rota `/servico`, que vincula serviços direto à OS, não sincroniza o checklist. O formulário de OS usa `PUT /os/:id`, que sincroniza.
- A categoria `ATRASADA` existe, mas o sistema não marca atraso sozinho (regra 6). O selo de prazo das listas é só visual.
- Não há tela de situações. A categoria de uma situação nova é escolhida pela API (`POST /situacao` com `categoriaId`).
- O bundle principal do desktop passou de 500 kB. Se pesar, carregar as rotas sob demanda (`React.lazy`).
- Fase 5: as visões (Gantt, linha do tempo por usuário, Kanban) usam `dataInicio`, `dataPrazo`, a categoria da situação e o histórico.
