# ADR 016 — Briefing e contrato com vários imóveis

**Status:** Proposto · **Data:** 2026-11-23

## Contexto
A Fase 5 do `PLANO_EXECUÇÃO.md` pede o briefing do cliente: um formulário montado pelo administrador a partir de modelos reutilizáveis, com campos livres (texto curto e longo, número, data, checklist com quantidade e outros), reordenáveis, que a equipe preenche para conhecer o cliente. O briefing preenchido vira um relatório geral e serve para construir o contrato. O exemplo do plano pergunta "Quantas casas" e repete, para cada casa, endereço, tipo de projeto, cômodos e áreas.

Até aqui, o contrato tinha um imóvel só (`Contrato.imovelId`) e um checklist de tipos de serviço (ADR 012). O retrato do selo guardava um imóvel, e a linha do tempo do projeto copiava os templates uma vez (ADR 013).

Decisões do usuário:
- quem preenche é a **equipe, no desktop**, durante a conversa com o cliente;
- o briefing é de um **cliente ou de um lead**. Na conversão do lead, o briefing passa ao cliente;
- o briefing vira contrato de quatro formas: **relatório em PDF**, **campos de mesclagem** `{{briefing.chave}}`, botão **"Criar contrato"** e **preenchimento do cadastro** (imóveis e tipos de serviço);
- **valores**, como o "Preço" do exemplo, podem ser campos do briefing e aparecem no relatório, mas não viram campos de contrato, imóvel, projeto ou OS;
- a repetição é um **grupo com botão "adicionar"**;
- o cadastro vem de **tipos de campo especiais**: endereço do imóvel, tipo de imóvel, área total, área útil e tipos de serviço;
- **o contrato pode ter mais de um imóvel**, com os **tipos de serviço por imóvel**;
- o projeto continua um só por contrato, com as **etapas copiadas para cada imóvel**;
- `{{imovel.*}}` continua valendo para o **primeiro imóvel**, e `{{imoveis.lista}}` traz todos;
- duas permissões novas: **MODELO_BRIEFING** (montar modelos) e **BRIEFING** (preencher);
- filtros da lista de briefings: **busca, cliente ou lead e período**. Lista de modelos: **título e tipo de serviço**;
- o PDF do briefing de lead só é gravado **depois da conversão**, na pasta do cliente.

## Opções consideradas

**Campos do formulário**
1. **JSON com a estrutura e as respostas no briefing**: menos tabelas, mas sem chave estrangeira entre resposta, campo e imóvel.
2. **Tabelas de campos e de respostas**: o modelo tem `CampoModeloBriefing`, o briefing guarda a cópia em `CampoBriefing`, e cada resposta aponta para o campo e a repetição.

**Mudar o modelo depois de usado**
1. **Os briefings seguem o modelo**: uma pergunta removida apagaria respostas já dadas.
2. **O briefing copia os campos ao nascer**, como a linha do tempo copia o template (ADR 013).

**Vários imóveis no contrato**
1. **Um contrato por imóvel**: cada casa com o seu contrato, mas o cliente assina vários documentos para um negócio só.
2. **Tabela `ContratoImovel`**, com os tipos de serviço por imóvel em `ContratoTipoServico`.

## Decisão
Opção 2 nos três pontos. O valor da resposta é um campo `Json` com o formato do tipo do campo, conferido pela service.

**Banco** (`backend/prisma/schema/Briefing/`, `Contrato/` e `Projeto/Etapas.prisma`; migração `20261119200000_briefing_contrato_varios_imoveis`)

| Model | Mudança |
| :--- | :--- |
| `TipoCampoBriefing` | nova tabela de apoio, no seed: `TITULO`, `TEXTO_CURTO`, `TEXTO_LONGO`, `NUMERO`, `DATA`, `SIM_NAO`, `SELECAO`, `CHECKLIST`, `GRUPO`, `ENDERECO_IMOVEL`, `TIPO_IMOVEL`, `AREA_TOTAL`, `AREA_UTIL`, `TIPOS_SERVICO` |
| `ModeloBriefing` | novo: `titulo` (único), `descricao`, `tipoServicoId` opcional, `ativo` |
| `CampoModeloBriefing` | novo: `paiId` (o grupo), `tipoCampoId`, `rotulo`, `chave` (única no modelo), `ajuda`, `obrigatorio`, `comQuantidade`, `opcoes` (`Json`), `ordem` |
| `Briefing` | novo: `modeloBriefingId`, `clienteId` ou `leadId`, `titulo`, `data` (`DATE`), `documentoId` (PDF), `criadoPorId`, `ativo` |
| `CampoBriefing` | novo: a cópia dos campos do modelo, com a mesma estrutura |
| `RespostaBriefing` | nova: `campoId`, `instancia` (0 fora de grupo; 1, 2... em cada item do grupo), `valor` (`Json`), `imovelId` (imóvel criado a partir do endereço). No grupo, o valor é a quantidade de itens |
| `Contrato` | sai `imovelId`; entra `briefingId` opcional |
| `ContratoImovel` | nova: imóveis do contrato, chave `contratoId` + `imovelId`, com `ordem` |
| `ContratoTipoServico` | ganha `imovelId`: chave `contratoId` + `imovelId` + `tipoServicoId`, ligada a `ContratoImovel` |
| `RetratoImovel` | nova: cada imóvel do retrato, com endereço, tipo, áreas e proprietário. Os campos de imóvel e proprietário saem de `RetratoContrato` |
| `RetratoTipoServico` | passa a ser do imóvel do retrato (`retratoImovelId`) |
| `LinhaDoTempo` | ganha `imovelId` opcional. Único por projeto, imóvel e etapa de origem |

A migração foi editada à mão para **preservar os dados**: o imóvel de cada contrato virou o primeiro `ContratoImovel`, os tipos marcados passaram a ser desse imóvel, e cada retrato ganhou um `RetratoImovel` com o que já guardava. No banco de desenvolvimento, os 12 contratos e os 80 tipos marcados foram preservados. O banco foi salvo antes da migração.

**Regras do briefing** (`backend/src/briefing/`)
- Estrutura do modelo: chave em camelCase e única, grupo só no primeiro nível e com campos dentro, opções na seleção e no checklist, no máximo um campo de cada tipo especial por nível e o endereço sempre acompanhado do tipo de imóvel (o imóvel novo exige o tipo).
- O briefing copia os campos do modelo. Mudar ou desativar o modelo não muda os briefings feitos.
- As respostas são gravadas de uma vez (`PUT /briefing/:id/respostas`); as que não vêm são apagadas. Obrigatórios sem resposta não impedem a gravação: aparecem em `pendencias`.
- Mudar um endereço desfaz a ligação dele com o imóvel criado antes.
- **Criar os imóveis** exige o briefing com cliente, sem pendências, com endereço completo e tipo de imóvel. Cada endereço vira um imóvel do cliente, ou reaproveita o imóvel dele com o mesmo CEP, número e complemento. Exige Ver em Briefings e Criar ou Editar em Clientes.
- **Sugestão do contrato**: o cliente, o título e cada imóvel com os tipos de serviço do mesmo nível do endereço; sem eles, os de fora dos grupos.
- **Mesclagem**: `{{briefing.chave}}` traz a resposta em texto. No campo de grupo, traz a resposta de cada item ("Casa 1: 3; Casa 2: 2"). Sem briefing ou sem resposta, fica vazio.
- Na conversão do lead, os briefings dele passam ao cliente.

**Regras do contrato com vários imóveis**
- **Regra 1:** cada imóvel do contrato está ativo e vinculado ao cliente, aparece uma vez e tem ao menos um tipo de serviço.
- O contrato assinado não muda imóveis, tipos nem briefing (vira aditivo).
- O retrato do selo guarda cada imóvel com o proprietário e os tipos dele.
- `{{imovel.*}}`: o primeiro imóvel. `{{imoveis.lista}}`: todos, numerados, um por linha, com os serviços de cada um. `{{contrato.servicos}}`: os tipos de todos os imóveis, cada um uma vez.
- **Regras 2 e 3:** na assinatura, as etapas dos tipos de cada imóvel são copiadas uma vez por imóvel, com as setas dentro de cada cópia. A etapa feita à mão pode ser de um imóvel ou do projeto todo.
- A OS de projeto fica no imóvel da etapa dela ou, com um imóvel só no contrato, nesse imóvel.

**API**

| Rota | Permissão |
| :--- | :--- |
| `GET /modelo-briefing`, `/tipos-campo`, `/:id` | aberta a quem está logado |
| `POST`, `PUT`, `DELETE /modelo-briefing` | `MODELO_BRIEFING` criar, editar, excluir |
| `GET /briefing` (filtros `busca`, `clienteId`, `leadId`, `dataInicio`, `dataFim`), `/:id`, `/:id/relatorio`, `/:id/contrato` | `BRIEFING` ver |
| `POST /briefing` | `BRIEFING` criar |
| `PUT /briefing/:id` | `BRIEFING` editar |
| `PUT /briefing/:id/respostas`, `PUT /briefing/:id/pdf` | `BRIEFING` criar ou editar |
| `POST /briefing/:id/imoveis` | `BRIEFING` ver, e a service confere Criar ou Editar em `CLIENTE` |
| `DELETE /briefing/:id` | `BRIEFING` excluir |
| `POST`, `PUT /contrato` | `imovelId` e `tiposServicoIds` dão lugar a `imoveis: [{ imovelId, tiposServicoIds }]`; entra `briefingId` |
| `GET /projeto/:id/linha-do-tempo` | traz `imoveis`; cada etapa traz `imovelId` e o endereço |

No seed, `SOCIO` tem tudo em `BRIEFING` e criar, editar e excluir em `MODELO_BRIEFING`; `ARQUITETO` e `ADMINISTRATIVO` veem, criam e editam briefings; `ESTAGIARIO` só consulta. O seed também cria o modelo **"Briefing residencial (exemplo)"**, com o exemplo do plano: serviços de interesse, o grupo "Casa" (endereço, tipo, terreno, tipo de projeto, venda, aluguel, tamanho, preço, ambientes com quantidade, áreas mínima e máxima) e observações. Os cômodos do plano viraram um checklist "Ambientes" com quantidade.

**Desktop**
- **Modelos de Briefing**: lista com filtros e "Duplicar", e o construtor com a paleta de tipos, os campos em cards (rótulo, chave `{{briefing.…}}` gerada do rótulo, ajuda, obrigatório, opções, quantidade), os grupos com os campos de dentro, a ordem por ↑ e ↓ e a aba "Pré-visualizar".
- **Briefings**: lista com busca, cliente, lead e período; modal "Novo briefing" (modelo, cliente ou lead, título e data); tela de preenchimento com o grupo "+ Adicionar", busca de CEP, checklist com quantidade e checklist em árvore dos tipos de serviço; relatório com "Gravar PDF na pasta do cliente" (`<id> - <cliente>\Briefings\Briefing <id>.pdf`); e "Criar contrato", que cria os imóveis e abre o Novo Contrato preenchido (`/contratos/cadastrar?briefing=ID`).
- **Contrato**: a seção "Imóveis e Serviços" marca os imóveis do cliente, com um checklist de tipos por imóvel, a ordem por ↑ e ↓ e "Mesmos serviços do imóvel 1". Detalhe, lista e retrato mostram os imóveis.
- **Linha do tempo do projeto**: com mais de um imóvel, o card mostra o número do imóvel, e o filtro mostra um imóvel, o projeto todo ou tudo. A etapa nova entra no imóvel do filtro.

## Consequências
- `.claude/rules/dominio.md` muda nos termos Contrato, Retrato e Linha do tempo, nos termos novos Briefing e Modelo de briefing, nas regras 1, 3 e 11 e em "Fora de escopo".
- Um modelo de contrato antigo com `{{imovel.endereco}}` continua funcionando, mas mostra só o primeiro imóvel. Para vários imóveis, use `{{imoveis.lista}}`.
- Com muitos imóveis e muitas etapas, a linha do tempo fica grande; o filtro por imóvel ajuda.
- O briefing de lead não gera PDF nem contrato até a conversão.
- Os imóveis criados pelo briefing não têm proprietário nem documentos: completam-se na ficha do cliente.
- Não há link para os briefings na ficha do cliente nem na tela de leads; a lista de briefings filtra por eles.
