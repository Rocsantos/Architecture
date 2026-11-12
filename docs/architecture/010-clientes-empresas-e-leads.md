# ADR 010 — Cliente PF ou PJ, empresas com representante e leads

**Status:** Proposto · **Data:** 2026-11-12

## Contexto
O plano `PLANO_IMPLEMENTAÇÃO.md` muda três pontos do cadastro de pessoas:

1. **Empresa (`PessoaJuridica`)**: o cartório pede o **contrato social** para registrar o imóvel, e a inscrição municipal sai do escopo. A empresa ganha um nome e um meio de contato (e-mail ou telefone). O representante legal pode ser o cliente ou outra pessoa. Representante e contato não são exigidos no cadastro, mas o representante é exigido para emitir contrato em nome da empresa.
2. **Cliente**: deixa de exigir pessoa física. Pode ser pessoa física ou **somente pessoa jurídica**, liga-se a **uma ou mais empresas** e precisa de **e-mail ou celular** (um dos dois basta).
3. **Lead**: interessado com primeiro nome, um contato (e-mail ou celular) e o canal por onde chegou. Vira cliente quando o cadastro completo é preenchido.

Antes, `Cliente.pfId` era obrigatório, `Cliente.pjId` ligava no máximo uma empresa (1:1), o e-mail era obrigatório e `PessoaJuridica.representanteId` era obrigatório e único, sempre a PF do próprio cliente.

Decisões do usuário durante a implementação:
- o canal do lead é uma **tabela de apoio** (WhatsApp, Instagram, E-mail, Telefone, Indicação, Site);
- emitir contrato em nome da empresa exige **representante legal**; o contato da empresa é opcional;
- a permissão `LEAD` é **igual à de `CLIENTE`** em cada cargo;
- a lista de leads filtra por nome/contato, canal e período de cadastro, e guarda o **último dia de contato** para achar os leads há mais tempo sem retorno.

## Opções consideradas

**Cliente PF ou PJ**
1. **Herança com tabelas `ClientePF` e `ClientePJ`**: espelha a frase "ambas herdam do Cliente", mas duplica relações (imóveis, contratos, OS) ou exige uma tabela base de qualquer jeito.
2. **`Cliente` como base, com `pfId` opcional e as empresas num vínculo N:N**: o cliente PF tem `pfId`; o cliente só PJ não tem `pfId` e tem ao menos uma empresa. Imóveis, contratos, OS e documentos continuam ligados ao `Cliente`.

**Em nome de quem sai o contrato**
1. **Continuar deduzindo pelo cliente**: com várias empresas por cliente, não há como saber qual delas contrata.
2. **`Contrato.pjId` opcional**: vazio, o contrato sai em nome da pessoa física; preenchido, em nome daquela empresa, que precisa ser do cliente.

**Canal do lead**
1. **Só indicar se o contato é e-mail ou celular**: já se deduz dos campos preenchidos.
2. **Tabela de apoio `MeioContato`**: guarda o canal de origem, como pede o plano.

## Decisão
Opção 2 nos três pontos.

**Banco** (`backend/prisma/schema/Pessoas/`, `Contrato/Contrato.prisma`, migração `20261112212354_pj_cliente_lead`)

| Model | Mudança |
| :--- | :--- |
| `PessoaJuridica` | sai `inscricaoMunicipal` e `copiaInscricao`; entram `contratoSocial` (NIRE, `VARCHAR(31)`) e `copiaContratoSocial`; entram `contatoNome` e `contato`; `representanteId` fica opcional e deixa de ser único (uma pessoa pode representar várias empresas) |
| `Cliente` | `pfId` e `email` ficam opcionais; sai `pjId` |
| `ClientePessoaJuridica` | novo vínculo N:N, chave `clienteId` + `pjId` |
| `Contrato` | novo `pjId` opcional: a empresa contratante |
| `Lead` | novo: `nome` (primeiro nome), `email`, `celular`, `meioContatoId`, `ultimoContatoEm` (`DATE`), `clienteId` (único, preenchido na conversão), `ativo` |
| `MeioContato` | nova tabela de apoio, populada no seed |

A migração foi editada à mão para **preservar os dados**: cada `Cliente.pjId` vira uma linha de `ClientePessoaJuridica`, e o contrato de um cliente com empresa recebe `Contrato.pjId` (a mesclagem já usava a razão social nesses casos). A inscrição municipal é descartada, como pede o plano; no banco de desenvolvimento não havia empresas.

**Regras na service**
- `ClienteService` (`backend/src/pessoas/cliente/cliente.service.ts`):
  - exige e-mail ou celular (400) e pessoa física ou ao menos uma empresa (400);
  - grava cliente, pessoa física e empresas numa transação. Na edição, a lista `pessoasJuridicas` substitui os vínculos;
  - cada empresa vem nova (sem `id`) ou já cadastrada (com `id`: atualiza e vincula). CNPJ repetido sem `id` responde 409 com a orientação de buscar pelo CNPJ;
  - o representante vem como `representanteEhCliente: true` (a PF do cliente; 400 se o cliente não tem PF), como pessoa nova em `representante` (procurada pelo CPF: atualiza a que existe ou cria) ou como `representanteId` (`null` remove);
  - um CPF que já é de outro cliente responde 409;
  - com `leadId`, o lead passa a apontar para o cliente criado, na mesma transação. Lead já convertido responde 409.
- `ContratoService`: com `pjId`, a empresa precisa estar em `ClientePessoaJuridica` do cliente (400) e ter representante (400). Sem `pjId`, o cliente precisa ter pessoa física (400). A checagem roda ao criar e ao editar o contrato e de novo ao selar versão ou aditivo, porque o representante pode ter sido removido depois. Depois da assinatura, a empresa contratante não muda (409).
- Mesclagem (`backend/src/contrato/mesclagem.ts`): nome e documento vêm da empresa contratante, se houver. CPF, RG e estado civil são de **quem assina**: o representante da empresa ou o titular. Novo campo `{{cliente.representanteCargo}}`.
- `LeadService` (`backend/src/pessoas/lead/`): exige e-mail ou celular e um canal existente. Sem data, o último contato é hoje (fuso de Brasília). Lead convertido não muda (409). A lista traz só leads ativos e não convertidos, ordenados pelo último contato mais antigo.

**API**

| Rota | Mudança |
| :--- | :--- |
| `GET/POST/PUT/DELETE /cliente` | respondem em `ResponseDTO`; corpo com `pf` opcional, `pessoasJuridicas[]` e `leadId` |
| `GET /pj/cnpj/:cnpj` | nova: busca a empresa para vinculá-la a outro cliente |
| `/pj` | respondem em `ResponseDTO`; `PUT /pj/:id` passa a se chamar `pessoaJuridicaAtualizar` |
| `POST/PUT /contrato` | aceitam `pjId` |
| `GET /lead` | filtros `busca`, `meioContatoId`, `criadoDe`, `criadoAte`, `ultimoContatoAte` |
| `GET /lead/meios-contato` | lista auxiliar, sem permissão específica |
| `GET/POST/PUT/DELETE /lead/:id` | entidade `LEAD` |

**Permissões**: entidade `LEAD` no `ENTIDADE`, no catálogo do seed e no tipo `Entidade` do desktop. No seed, cada cargo recebe em `LEAD` o mesmo que tem em `CLIENTE` (`SOCIO` tudo; `ARQUITETO`, `ADMINISTRATIVO` e `ESTAGIARIO` ver, criar e editar). Converter um lead exige `criar` em `CLIENTE`.

**Desktop**
- Cadastro de cliente (`desktop/src/pages/cliente/`): escolha do tipo (PF ou só PJ, fixo depois do cadastro), cartões de empresa com contrato social, contato e representante ("o próprio cliente", "outra pessoa" ou "informar depois"). O CNPJ já cadastrado é carregado ao sair do campo, para vincular em vez de duplicar. Os anexos de CNPJ e contrato social são por empresa.
- O formulário virou o componente `FormularioCliente`, usado na página e no modal de conversão do lead.
- Contrato: o campo "Contratante" lista a pessoa física (se houver) e as empresas do cliente, avisando as sem representante.
- Leads (`desktop/src/pages/lead/`, rota `/clientes/leads`, menu de Clientes): lista com filtros, "Contatei hoje", edição em modal e "Virar cliente", que abre o cadastro de cliente com nome, e-mail e celular do lead.
- A pasta do cliente na rede usa o nome da PF ou, no cliente só PJ, a razão social da primeira empresa (`nomeDoCliente`).

## Consequências
- `.claude/rules/dominio.md` foi atualizado com o usuário: cliente PF ou PJ, empresa, lead, contrato em nome de empresa, a regra 12 e a permissão `LEAD` na regra 11.
- Contratos antigos de clientes com empresa passam a sair explicitamente em nome dela. Versões já seladas não mudam.
- Ao remover o vínculo de uma empresa, os contratos antigos continuam apontando para ela; só contratos novos passam pela checagem.
- Um lead convertido sai da lista de leads e fica ligado ao cliente por `Lead.clienteId`.
- `DELETE /pj/:id` continua apagando de fato e falha se a empresa tiver vínculos. Desativar empresa fica para quando houver pedido.
- Documentos do representante (cópia de CPF e RG de um terceiro) não têm anexo próprio por enquanto.
