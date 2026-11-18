# ADR 011 — Imóveis com proprietário e vínculo N:N com clientes

**Status:** Proposto · **Data:** 2026-11-18

## Contexto
A Fase 1 do `PLANO_EXECUÇÃO.md` pede que o cliente tenha vários imóveis, num vínculo N:N, e que o imóvel tenha endereço, tipo (casa, apartamento, terreno, comercial), área total e útil, datas de criação e atualização, um proprietário opcional (pessoa física ou jurídica, que pode ou não ser o cliente), um meio de contato com o proprietário e os documentos do imóvel e do proprietário.

Antes, `Endereco` guardava o endereço e `ImovelCliente` ligava um cliente a um endereço. Contrato, OS e `DocumentoImovel` apontavam para `ImovelCliente.id`. O imóvel não tinha tipo, área nem proprietário, e o cadastro do cliente tinha uma única seção "Endereço do Cliente / Imóvel Principal".

Decisões do usuário durante a implementação:
- o **preço** do imóvel fica fora, mantendo a regra de domínio que deixa valores fora de escopo;
- o contato usa a tabela **`MeioContato`** (canal + valor): no imóvel, para o proprietário, e também na pessoa física e no contato da empresa. O cliente mantém e-mail, celular e telefone;
- o imóvel é criado numa **modal**, no cadastro e na edição do cliente e no Novo/Editar Contrato, depois de escolher o cliente;
- documentos do imóvel: **escritura** e **planta / habite-se**. Os do proprietário que não é o cliente seguem os do cliente: CPF e RG (PF), CNPJ e contrato social (PJ);
- a lista `GET /imovel` filtra por **busca no endereço** e por **cliente**;
- a permissão continua na entidade **`CLIENTE`**.

## Opções consideradas

**Onde fica o endereço**
1. **`Imovel` aponta para `Endereco` (1:1)**: mantém a tabela, mas cada imóvel teria sempre um endereço só dele, com uma junção a mais em toda consulta.
2. **Endereço embutido em `Imovel`**: o plano lista o endereço como parte do imóvel, e `Endereco` não era usado por mais nada.

**Vínculo com o cliente**
1. **Manter `ImovelCliente` com id próprio**: o id do vínculo continuaria sendo o "imóvel" de contratos e OS, e um mesmo imóvel de dois clientes viraria dois registros.
2. **`ClienteImovel` com chave composta**, como `ClientePessoaJuridica`: o imóvel tem id próprio e pode ser de vários clientes.

**Proprietário**
1. **Nome e documento livres no imóvel**: não reaproveita PF e PJ e não permite anexar documentos do proprietário.
2. **`proprietarioPfId` ou `proprietarioPjId`**: a pessoa ou empresa cadastrada, nova ou existente (procurada pelo CPF ou CNPJ), com os documentos ligados a ela.

## Decisão
Opção 2 nos três pontos.

**Banco** (`backend/prisma/schema/Projeto/Imovel.prisma`, migração `20261118140000_imoveis`)

| Model | Mudança |
| :--- | :--- |
| `Imovel` | novo: endereço (`cep`, `estado`, `cidade`, `bairro`, `logradouro`, `numero`, `complemento`), `tipoImovelId`, `areaTotal` e `areaUtil` (`DECIMAL(10,2)`, m²), `proprietarioPfId` ou `proprietarioPjId`, `proprietarioMeioContatoId`, `proprietarioContato`, `ativo`, `criadoEm`, `atualizadoEm` |
| `ClienteImovel` | novo vínculo N:N, chave `clienteId` + `imovelId` |
| `TipoImovel` | nova tabela de apoio, populada no seed: Casa, Apartamento, Terreno e Comercial |
| `PessoaFisica` | entram `meioContatoId` e `contato` |
| `PessoaJuridica` | entra `meioContatoId`, o canal do `contato` que já existia |
| `Contrato`, `OrdemDeServico`, `DocumentoImovel` | `imovelId` passa a apontar para `Imovel` |
| `Endereco`, `ImovelCliente` | removidos |

A migração foi editada à mão para **preservar os dados**: cada `ImovelCliente` vira um `Imovel` com o **mesmo id** e o endereço embutido, e o vínculo vira uma linha de `ClienteImovel`. Assim, contratos, OS e documentos continuam no mesmo imóvel. O tipo dos imóveis antigos fica vazio (`tipoImovelId` é opcional no banco), e a API exige o tipo no cadastro de imóvel novo. No banco de desenvolvimento, os 11 imóveis, os 12 contratos e as 55 OS com imóvel foram preservados.

**Regras na service** (`backend/src/projeto/imovel/imovel.service.ts`)
- O cadastro exige ao menos um cliente ativo, um tipo existente e o endereço completo (400 ou 404).
- O proprietário é uma pessoa física **ou** uma empresa (400 se vierem os dois). Pessoa nova em `proprietarioPf` é procurada pelo CPF e empresa nova em `proprietarioPj` pelo CNPJ: atualiza a que existe ou cria. Na edição, informar qualquer campo de proprietário substitui o atual; sem nenhum, o proprietário fica.
- Canal de contato inexistente responde 404, no imóvel, na PF e na PJ (`backend/src/pessoas/meioContato.ts`).
- **Regra 1** com o vínculo N:N: o imóvel do contrato e da OS antiga precisa estar ativo e vinculado ao cliente (`validarImovelDoCliente`, 400). Na OS antiga, o código de resposta desse caso passou de 409 para 400, igual ao do contrato.
- Desativar o imóvel ou desfazer o vínculo não muda contratos e OS que já apontam para ele.
- Não há bloqueio de endereço repetido: dois terrenos "S/N" no mesmo CEP são possíveis. A modal sugere vincular um imóvel já cadastrado no mesmo CEP.

**API**

| Rota | Permissão | Mudança |
| :--- | :--- | :--- |
| `GET /imovel` | `CLIENTE` ver | nova: filtros `busca` (endereço e CEP) e `clienteId`, paginada |
| `GET /imovel/tipos` | logado | nova: lista auxiliar dos tipos |
| `GET /imovel/:id` | `CLIENTE` ver | nova: proprietário completo, clientes e documentos |
| `POST /imovel` | `CLIENTE` criar ou editar | nova: imóvel, proprietário e `clienteIds` |
| `PUT /imovel/:id` | `CLIENTE` criar ou editar | nova: os clientes mudam pelas rotas de vínculo |
| `POST /imovel/:id/clientes/:clienteId` | `CLIENTE` criar ou editar | nova: vincula a mais um cliente (repetir não muda nada) |
| `DELETE /imovel/:id/clientes/:clienteId` | `CLIENTE` editar | nova: desfaz o vínculo |
| `DELETE /imovel/:id` | `CLIENTE` excluir | nova: desativa |
| `/endereco` | — | removida |
| `GET /cliente/:id` e lista | — | `imoveis` passa a ser `[{ imovelId, imovel }]`, só os ativos |
| `POST/PUT /pf`, `/pj`, `/cliente` | — | aceitam `meioContatoId` e `contato` na PF e `meioContatoId` na PJ |

**Desktop**
- Modal de imóvel (`desktop/src/pages/imovel/`): endereço com ViaCEP, sugestão de imóvel já cadastrado no mesmo CEP para vincular, tipo, áreas, anexos de escritura e planta / habite-se, proprietário ("não informado", "o próprio cliente", "empresa do cliente", "outra pessoa física" ou "outra empresa", com os anexos dela) e contato do proprietário (canal + valor). Abre num portal, porque pode estar dentro do formulário de cliente.
- Cadastro de cliente: a seção de endereço deu lugar a "Imóveis do Cliente", com cartões. Os imóveis são gravados depois do cliente, como as empresas: novos, editados, vinculados e desvinculados. Um imóvel que falha continua na tela para nova tentativa.
- Contrato: botão "+ Novo imóvel" ao lado do campo Imóvel. A modal grava na hora, recarrega os imóveis do cliente e já marca o novo.
- PF (representante) e empresa ganharam o canal do contato. A ficha do cliente mostra tipo, áreas e proprietário de cada imóvel.
- Os documentos do imóvel e do proprietário ficam na pasta do cliente de onde a modal foi aberta, com o id do imóvel no nome do arquivo (`ESCRITURA_IMOVEL12_<timestamp>.pdf`, `CPF_PROPRIETARIO_IMOVEL12_<timestamp>.pdf`).
- O `Modal` base passou a fechar só a modal de cima com o Esc.

## Consequências
- `.claude/rules/dominio.md` precisa refletir o imóvel novo (glossário e regra 1). A proposta de texto está no relato da Fase 1.
- A Fase 2 (contrato com dados redundantes) pode copiar do imóvel o endereço, o tipo, as áreas e o proprietário.
- Imóveis antigos ficam sem tipo até alguém editar. A modal exige o tipo ao salvar.
- `MeioContato` também tem canais de origem (Indicação, Site), que aparecem na lista de canais do contato. Separar os dois usos exige uma coluna nova na tabela de apoio.
- O contato do titular do cliente continua em e-mail, celular e telefone do `Cliente`. O contato da PF aparece só no representante; no proprietário terceiro, vale o contato do imóvel.
- Documentos de um imóvel com vários clientes ficam na pasta do cliente que estava aberto no anexo.
