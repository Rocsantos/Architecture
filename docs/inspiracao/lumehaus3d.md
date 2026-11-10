# Inspiração — Lume (Lumehaus3D)

**Data da análise:** 2026-11-04 · **Endereço:** [app.lumehaus3d.com](https://app.lumehaus3d.com/inicio)

Este relatório mapeia o que o Lume faz e o que não faz, com foco no **fluxo de arquitetura**: clientes, imóveis, contratos, projetos, ordens de serviço e linha do tempo. Financeiro, orçamento, precificação e custos estão fora do escopo desta análise.

---

## 1. Método

- O Lume é uma SPA (Vite + React + Supabase/Postgres). O HTML e os cerca de 270 módulos JavaScript públicos expõem as rotas, os textos das telas, os nomes das tabelas e várias regras de negócio.
- Essa leitura bastou para mapear as funcionalidades, então não foi preciso entrar com login.
- Itens marcados como "não identificado" podem existir em telas que dependem de dados reais da conta.

---

## 2. Visão geral

- **Proposta:** o Lume se apresenta como "Hub de IA para Arquitetos e Designers". É um SaaS web/PWA com várias organizações (escritórios).
- **Planos:** Essencial, Pro e Premium. Contratos e assinaturas, Gantt e relatório de alterações exigem Pro ou superior.
- **Papéis:**

| Papel | Acesso |
| :--- | :--- |
| Titular | Dono do escritório |
| Sócio | Acesso completo, incluindo o financeiro |
| Arquiteto | Projetos, tarefas, agenda e precificação, sem o financeiro |
| Administrativo | Tarefas, agenda e cadastro de clientes. Não ocupa assento pago |
| Convidado | Acesso restrito |

O acesso é definido por área e por nível. O padrão vem do papel e pode ser reduzido por pessoa.

**Módulos principais:** Início (painel), Comercial, Projetos, Tarefas, Agenda, Contratos, Drive, Precificação, Financeiro, Conteúdo de IA e Configurações.

---

## 3. O que o Lume faz — fluxo de arquitetura

| Área | Capacidades encontradas |
| :--- | :--- |
| **Clientes** | Pessoa física ou jurídica (CPF/CNPJ), endereço do cliente, texto de qualificação para o contrato, campos personalizados. Importação do Google Contatos com detecção de duplicados. Ficha com linha do tempo, propostas e vínculos. O cliente nasce no Comercial ou é cadastrado à mão. |
| **Comercial** (porta de entrada) | Leads e funil (Novo, Contatado, Qualificado, Proposta, Ganho, Perdido), prazos por etapa e automações. Propostas com opções e opcionais, versões, link público, aceite ou recusa com trilha. **A proposta aceita cria o projeto** com as fases da opção escolhida. |
| **Projeto** | Ficha com nome, cliente, tipo de trabalho (texto livre), cidade/UF, área em m², responsável e entrega prevista. Guias: Visão geral, Planejamento, Fases, Briefing, Levantamento, Croqui, Detalhamento, 3D, Arquivos, Notas, Documentos, Escopo, Portal e Conversa. Arquivar e restaurar. |
| **Fases, etapas e tarefas** | Duas estruturas: "fase e tarefa" ou "fase, etapa e tarefa", no estilo da Tabela CAU. A fase tem estado (prevista, em andamento, concluída) e **aprovação do cliente**. Fases e etapas podem ser reordenadas, e tarefas podem ser movidas entre etapas. |
| **Modelos de projeto** | Modelos do produto (Residencial completo, Comercial, Interiores comercial, Atendimento e propostas) e do escritório, criados a partir de um projeto existente. Incluem fases, tarefas, tags, **dependências e deslocamentos de início e prazo em dias**. O projeto criado vira uma cópia independente do modelo. |
| **Tarefas** | Vários responsáveis, data de início e de entrega, prioridade, tags. Status: backlog, a fazer, em andamento, revisão, concluída e bloqueada. **Dependências com detecção de ciclo** e adiamento em cascata do cronograma. Marcos, cronômetro e apontamento manual de horas. |
| **Visões e linha do tempo** | Por projeto: Lista, Kanban com colunas configuráveis pelo escritório, **Gantt com zoom** e Calendário. Visão global de tarefas com Inbox, Hoje, Atrasadas, Concluídas e Foco do dia. Agenda própria. |
| **Equipe** | Tela "quem trabalha em quê", horas da semana, tarefas atrasadas por pessoa e repasse de tarefa. Registro de ausências (férias, licença, folga). Log de atividade de tudo que a equipe cria ou altera. |
| **Calendário de prazos** | Dias úteis com feriados nacionais, incluindo Carnaval, Sexta-feira Santa e Corpus Christi calculados pela Páscoa. Feriados do escritório e horário comercial. |
| **Contratos** | Modelos de contrato do escritório com campos de mesclagem (cliente, CPF/CNPJ, endereço, cidade da obra, foro, fases, entrega prevista). O contrato é gerado **dentro do projeto**, na guia Documentos. Ciclo: rascunho, selado (hash SHA-256 e código de verificação público), assinado pelo escritório, assinado pelo cliente com código enviado por e-mail. Versões, **aditivos** e opção de usar um PDF próprio. Trilha de aceites. Limite mensal de contratos por plano. |
| **Escopo** | O que o contrato inclui, limite de alterações por fase e pedidos de alteração do cliente, aceitos ou recusados. Relatório exportável. |
| **Portal do cliente** | Um endereço por cliente com todos os projetos dele. Publicação de arquivos por versão e pedido de aprovação. O cliente marca pontos nos arquivos, e cada ponto pode virar pedido de alteração. O cliente também responde o briefing, assina o contrato e responde a pesquisa de satisfação de 0 a 10. |
| **Briefing e levantamento** | Questionário por seções enviado ao cliente e transcrição de reunião. Levantamento métrico por cômodo e parede, pontos de instalação, fotos e escaneamentos. |
| **Produção** | Croqui 2D com vista 3D. Detalhamento em conjuntos de pranchas com carimbo NBR 16752, emissões e revisões. Estudos 3D. Arquivos com versões, histórico, lixeira e importação do Google Drive. |
| **Outros** | Conversa por tópicos com menções, notas e notificações. Integrações com Google Agenda, Drive e Contatos e com assistentes de IA. Conteúdo de IA: cursos, prompts, assistentes e plugin para SketchUp. |

---

## 4. O que o Lume não faz — frente às funcionalidades de interesse do Arch

| Interesse do Arch | Situação no Lume |
| :--- | :--- |
| Cliente com projetos para **mais de um imóvel** | **Parcial.** O cliente tem vários projetos, mas não existe cadastro de imóvel. O projeto guarda só cidade, UF e área. Não há endereço do imóvel, proprietário diferente do cliente nem histórico por imóvel. |
| **Contrato de acordo com o tipo de serviço** | **Parcial.** Existem modelos de contrato, mas o "tipo de trabalho" é texto livre. Ele não escolhe o modelo de contrato nem o modelo de fases. A escolha é manual. |
| **Projeto só inicia com contrato** | **Não faz.** O projeto pode ser criado à mão sem contrato. Quando vem de uma proposta aceita, recebe apenas o selo "Aguardando contrato", e as tarefas seguem normalmente. |
| **Ordens de serviço** numa linha do tempo, com o que cada usuário faz, o que está pronto, em dia ou atrasado | **Parcial.** Não existe o conceito de OS com responsável e revisor. O trabalho é feito em tarefas, com Gantt por projeto e listas de atrasadas. Não foi identificada uma linha do tempo única que cruze os projetos por pessoa. |
| **Linha do tempo a partir das etapas do tipo de serviço** | **Parcial.** Os modelos de projeto têm deslocamentos e dependências, mas não estão ligados ao tipo de serviço contratado nem à data de assinatura do contrato. |
| Limitações gerais | Funciona apenas na web/PWA, sem acesso a disco local ou a pastas de rede (UNC). Recursos centrais dependem de plano pago. |

---

## 5. Comparativo com o Arch

| Interesse | Situação no Arch (código atual) |
| :--- | :--- |
| Cliente com vários imóveis | **Pronto no modelo de dados.** `Cliente` se liga a `ImovelCliente`, que se liga a `Endereco`. A OS já aceita um imóvel. |
| Contrato | **Não existe** ainda. |
| Projeto | **Não existe** ainda. Hoje a OS é o topo do fluxo. |
| Ordem de serviço | Tem cliente, imóvel, responsável, revisor, situação, prazo, serviços (tipos), tags e documentos. Tela de lista e cadastro pronta. |
| Etapas e linha do tempo | `Etapa` pertence a `TipoServico`, sem ordem nem duração. `LinhaDoTempo` registra a etapa de cada OS. Ainda não há visão de linha do tempo. |
| Arquivos | Gravação na rede UNC pelo app desktop, o que o Lume não oferece. |

---

## 6. Ideias do Lume a considerar (sem financeiro)

- Modelos de etapas com duração e dependências.
- Calendário de dias úteis com feriados nacionais e do escritório.
- Aprovação de fase pelo cliente.
- Versões e aditivos de contrato.
- Kanban com situações configuráveis pelo escritório.
- Gantt por projeto e visão "quem trabalha em quê".
- Registro de ausências da equipe.
- Trilha de atividade.

---

## 7. Decisões do Arch (entrevista de 2026-11-04)

| Tema | Decisão |
| :--- | :--- |
| Hierarquia | O **contrato** gera um **projeto** (1:1), e o projeto tem várias **OS**. O contrato liga cliente, imóvel e tipos de serviço. |
| Início do projeto | O projeto **só nasce de um contrato**. Não existe "novo projeto" solto, e o backend garante a regra. Gatilho previsto: contrato com versão assinada, a confirmar no ADR. |
| OS do projeto | Um contrato pode cobrir **vários tipos de serviço**. Ao criar o projeto, o sistema **sugere uma OS para cada tipo de serviço filho** (tipos associados). O usuário ajusta. |
| Etapas | As etapas do tipo de serviço viram o **checklist da OS**, registrado na linha do tempo dela. |
| Prazos | As datas de início e prazo de cada OS são **preenchidas à mão**. |
| Status | O status vem **só da Situação**. O escritório cria situações com nome e cor, e cada uma pertence a uma **categoria fixa**: a fazer, em andamento, em revisão, concluída ou atrasada. |
| Revisor | O **revisor aprova a conclusão**. O responsável envia para revisão, e só o revisor conclui ou devolve com ressalva. |
| Visões | Gantt do projeto, linha do tempo por usuário, painel de prazos e Kanban por situação, todos com **filtros por situação e tags**. |
| Contrato | Modelo, versões e aditivos. O modelo fica **vinculado ao tipo de serviço pai**, sugerido e trocável. O PDF é **gerado no desktop** e gravado na pasta do cliente. A assinatura é registrada com o **upload do PDF assinado**. |
| Permissões | Novos papéis: ADMIN, Sócio (contratos, modelos e projetos), Arquiteto (executa e revisa OS) e Administrativo (clientes e consulta). |
| Fora de escopo | Financeiro, orçamento, valores, parcelas e custos. Ficam como sugestão futura. |

### Próximos passos

1. **Correções** que travam o fluxo atual (rotas do desktop, autenticação, validação, linha do tempo).
2. **Papéis e permissões.**
3. **Contratos**, com modelos, versões e aditivos. Feito no [ADR 007](architecture/007-contratos.md).
4. **Projeto e OS**, com OS sugeridas, checklist de etapas e aprovação do revisor. Feito no [ADR 008](architecture/008-projeto-e-os.md).
5. **Visões da linha do tempo**, com Gantt, linha do tempo por usuário, painel de prazos, Kanban e tags. Feito no [ADR 009](architecture/009-visoes-da-linha-do-tempo.md).

Cada passo terá o seu ADR em [Arquitetura](architecture/001-configuracoes-plataforma.md).
