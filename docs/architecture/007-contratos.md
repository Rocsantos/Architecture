# ADR 007 — Contratos: modelos, versões seladas, aditivos e PDF assinado

**Status:** Proposto · **Data:** 2026-11-09

## Contexto
A Fase 3 do roadmap (`docs/inspiracao/lumehaus3d.md`, seção 7) cria o contrato, de onde o projeto nasce na Fase 4. As regras de `dominio.md` que valem aqui:

- o contrato liga cliente, imóvel do próprio cliente (regra 1), um ou mais tipos de serviço e um modelo;
- o modelo fica vinculado ao tipo de serviço pai, sugerido e trocável;
- a versão selada é imutável. Antes da assinatura, uma mudança gera nova versão; depois, um aditivo (regra 8);
- o contrato passa a assinado com o upload do PDF assinado (regra 9);
- o PDF é gerado no desktop e gravado na pasta do cliente pelo Rust. O backend roda no Docker e não acessa a rede UNC (regra 10).

Financeiro, valores e parcelas continuam fora de escopo.

## Opções consideradas

**Ciclo do texto**
1. **Rascunho editável no servidor e botão "Selar"**: permite editar em várias sessões, mas pede mais um estado, mais rotas e regras para o rascunho.
2. **Selar ao criar**: o desktop mostra a prévia (modelo mesclado), o usuário revisa e a versão nasce selada. Corrigir é gerar outra versão, exatamente o que diz a regra 8.

**Versões e aditivos**
1. **Uma tabela com um indicador de aditivo**: menos código, mas mistura dois conceitos do glossário e numeração diferente na mesma tabela.
2. **Duas tabelas, `VersaoContrato` e `AditivoContrato`**: segue o glossário. A lógica comum (hash, PDF, assinatura) fica em funções da service.

**Geração do PDF**
1. **Impressão do navegador** (`window.print`): sem biblioteca, mas abre o diálogo do sistema e não grava sozinho na pasta do cliente.
2. **Crate Rust** (`printpdf`, `genpdf`): exige embutir arquivos de fonte e diagramar no Rust.
3. **jsPDF no desktop**: biblioteca JS madura, gera os bytes no próprio app e entrega ao comando Rust que já grava na pasta do cliente.

## Decisão
Opção 2 no ciclo do texto, opção 2 em versões e aditivos e opção 3 no PDF.

**Banco** (`backend/prisma/schema/Contrato/`, migração `20261109172409_contratos`)

| Model | Campos principais |
| :--- | :--- |
| `ModeloContrato` | `titulo`, `tipoServicoId`, `texto` (`MEDIUMTEXT`), `padrao`, `ativo` |
| `Contrato` | `titulo`, `clienteId`, `imovelId`, `modeloContratoId`, `situacaoContratoId`, `observacao`, `ativo` |
| `ContratoTipoServico` | par `contratoId` + `tipoServicoId` |
| `SituacaoContrato` | tabela de apoio do seed: `RASCUNHO`, `AGUARDANDO_ASSINATURA`, `ASSINADO` |
| `VersaoContrato` | `numero` por contrato, `texto`, `hash` (SHA-256), `criadoPorId`, `documentoId` (PDF gerado), `documentoAssinadoId`, `assinadaEm` |
| `AditivoContrato` | igual à versão, com `titulo` e `assinadoEm` |

Os PDFs são registros de `Documento` ligados ao cliente por `DocumentoCliente`, e aparecem na ficha do cliente.

**Campos de mesclagem** (`backend/src/contrato/mesclagem.ts`)
- Lista fixa, exposta em `GET /modelo-contrato/campos`: dados do cliente (nome, documento, CPF, RG, estado civil, CNPJ, razão social, representante, e-mail, telefone), do imóvel (endereço completo, cidade, UF, CEP), do contrato (número, título, serviços) e `data.hoje` por extenso, no fuso de Brasília.
- Um campo fora da lista recusa o texto com 400, no modelo, na versão e no aditivo. Um erro de digitação não chega ao contrato.
- A mesclagem acontece no backend, que tem todos os dados. O texto selado já vem preenchido.

**Regras na service** (`backend/src/contrato/contrato/contrato.service.ts`)
- Regra 1: o imóvel precisa ser do cliente do contrato (400).
- Só o sistema muda a situação: o contrato nasce em `RASCUNHO`, vai para `AGUARDANDO_ASSINATURA` ao selar uma versão e para `ASSINADO` com o PDF assinado.
- Só a **última versão** recebe o PDF assinado. Um contrato assinado recusa assinar de novo (409).
- Depois da assinatura, versão nova responde 409 e o aditivo passa a ser aceito. Antes dela, o aditivo responde 409.
- Depois da assinatura, só **título e observação** mudam no contrato. Cliente, imóvel, modelo e tipos de serviço ficam presos à versão assinada (409).
- Contrato assinado **pode ser desativado**, por decisão do usuário. Versões, aditivos e PDFs continuam no banco.
- Um modelo marcado como padrão desmarca o padrão anterior do mesmo tipo de serviço.

**API** (respostas em `ResponseDTO`)

| Rota | Permissão |
| :--- | :--- |
| `GET /modelo-contrato` (filtros `tipoServicoId`, `titulo`), `GET /modelo-contrato/campos`, `GET /modelo-contrato/:id` | Aberta a quem está logado |
| `POST`, `PUT`, `DELETE /modelo-contrato` | `MODELO_CONTRATO` criar, editar, excluir |
| `GET /contrato` (filtros `clienteId`, `tipoServicoId`, `titulo`), `GET /contrato/:id`, `GET /contrato/:id/previa` | `CONTRATO` ver |
| `POST /contrato`, `PUT /contrato/:id`, `DELETE /contrato/:id` | `CONTRATO` criar, editar, excluir |
| `POST /contrato/:id/versao`, `POST /contrato/:id/aditivo` | `CONTRATO` editar |
| `PUT /contrato/:id/{versao\|aditivo}/:itemId/pdf` e `.../assinatura` | `CONTRATO` editar |

**Permissões no seed:** `SOCIO` tem tudo em contratos e cria, edita e exclui modelos. `ADMINISTRATIVO` vê, cria e edita contratos, o que inclui gerar versões e enviar o PDF assinado. `ARQUITETO` e `ESTAGIARIO` só consultam contratos. Os cargos existentes recebem as linhas novas, e o que o ADMIN já marcou não muda.

**Desktop**
- Menu **Contratos**, com lista (filtros por título, tipo de serviço e cliente), cadastro, tela do contrato e modelos.
- O cadastro sugere o modelo padrão do primeiro tipo de serviço marcado. O usuário pode trocar.
- A tela do contrato mostra versões e aditivos com **Gerar PDF**, **Abrir**, **Enviar assinado** e **Ver texto**. Gerar de novo pede confirmação, porque substitui o arquivo.
- PDF: `desktop/src/services/pdf.service.ts` usa **jsPDF 4.2.1**, carregado sob demanda. A4, texto em parágrafos e rodapé com o número do contrato, a versão, a paginação e o SHA-256. A fonte padrão só cobre o Latin-1: aspas e travessões tipográficos viram o equivalente simples, e outros caracteres viram `?`.
- Arquivos na pasta do cliente (`<base>\<id> - <nome>\`): `Contrato 7 - versao 2.pdf` e `Contrato 7 - versao 2 - assinado.pdf`, gravados pelo `salvar_documento_rede_unc`.
- Comando Rust novo `abrir_arquivo` (`desktop/src-tauri/src/arquivos.rs`): abre o PDF com o app padrão pelo `tauri-plugin-opener`, chamado no Rust. Recusa caminho relativo, `..`, arquivo fora da pasta de documentos e extensão executável. Não exigiu permissão nova em `capabilities/default.json`.

## Consequências
- Depois do deploy, rodar o seed no banco. Sem as situações do contrato, criar contrato responde 500 com essa orientação. Em desenvolvimento:
```bash
docker-compose exec arch-backend npx prisma db seed
```
- O texto selado não guarda formatação (negrito, tabelas). Se o escritório precisar, o caminho é marcar trechos no texto e tratar no `pdf.service.ts`.
- O hash garante que o texto do banco não mudou. Ele não prova que o PDF assinado corresponde ao texto: a conferência é visual, pelo rodapé impresso.
- Aditivo não muda os tipos de serviço do contrato. Se um aditivo incluir um serviço novo, a Fase 4 precisa decidir como a OS desse serviço nasce.
- Trocar a pasta de documentos nas configurações impede abrir PDFs gravados na pasta antiga, porque `abrir_arquivo` só abre dentro da base atual.
- Se o Rust gravar o arquivo e o backend falhar, o arquivo fica na pasta sem registro. Tentar de novo usa o mesmo nome e substitui o arquivo.
- Fase 4: `POST /projeto` deve exigir contrato com situação `ASSINADO`.
- `SeletorCliente` e `clienteSelecionado.ts` estão em `pages/ordemServico/` e agora servem também a contratos. Se uma terceira tela usar, mover para `components/`.
