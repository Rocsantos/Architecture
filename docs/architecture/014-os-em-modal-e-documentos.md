# ADR 014 — OS em modal, documentos por categoria e trava de conclusão

**Status:** Proposto · **Data:** 2026-11-19

## Contexto
A Fase 4 do `PLANO_EXECUÇÃO.md` pede que a ordem de serviço seja uma modal no fluxograma de trabalhos, com as mesmas propriedades de antes, e que os arquivos de entrada (para fazer o trabalho) fiquem separados dos de saída (entrega). `DocumentoOS` ganha a categoria: entrada, saída ou revisão.

Antes, a OS tinha uma página de cadastro e edição (`/projetos/:projetoId/os/cadastrar` e `/os/:id/editar`) e uma ficha só de leitura (`OsDetalhesModal`). `DocumentoOS` só ligava o documento à OS, sem categoria nem autor, e não havia tela para anexar documentos à OS. No banco de desenvolvimento não havia nenhum documento de OS.

Decisões do usuário durante a implementação:
- a modal **substitui** a página da OS. Listas, Kanban, Gantt, linha do tempo por usuário e painel de prazos abrem a modal;
- **revisão só pelo revisor**, que pode devolver o mesmo documento da OS como revisão, para o responsável saber o que mudar antes de concluir;
- documento não é obrigatório para concluir, mas o **ADMIN pode ligar uma trava** na OS: com ela, a OS só conclui com **qualquer documento** anexado;
- os arquivos da OS ficam em `<idCliente> - <cliente>\Servicos\<idProjeto> - <projeto>\`: o "serviço" é o projeto.

## Opções consideradas

**Categoria**
1. **Enum do Prisma**: proibido pela rule do schema.
2. **Tabela de apoio `CategoriaDocumentoOS`**, populada no seed, como `SituacaoContrato`.

**Devolução como revisão**
1. **Anexar uma cópia como revisão**: duplica o arquivo e separa a nota do documento original.
2. **Mudar a categoria do mesmo documento** para revisão, com a observação do revisor: é o que o usuário descreveu.

**Pasta do projeto**
1. **Comando Rust novo** para gravar em subpasta.
2. **Parâmetro opcional `subpastas`** no `salvar_documento_rede_unc`: as chamadas atuais continuam iguais, e cada segmento é sanitizado.

## Decisão
Opção 2 nos três pontos.

**Banco** (`backend/prisma/schema/Projeto/Documentos.prisma`, migrações `20261119180000_documentos_da_os` e `20261119180100_documentos_da_os_autor`)

| Model | Mudança |
| :--- | :--- |
| `CategoriaDocumentoOS` | nova tabela de apoio: `ENTRADA`, `SAIDA`, `REVISAO` |
| `DocumentoOS` | entram `categoriaId`, `enviadoPorId` (quem anexou), `observacao` (nota da devolução), `criadoEm` e `atualizadoEm` |
| `OrdemDeServico` | entra `exigeDocumento` (trava definida pelo ADMIN) |

A coluna obrigatória `categoriaId` entrou sem valor padrão porque a tabela estava vazia. A segunda migração acrescenta a chave estrangeira do autor, que ficou de fora da primeira.

**Regras na service** (`backend/src/projeto/ordemDeServico/ordemDeServico.service.ts`)
- Anexar documento à OS exige Criar em Documentos. Documento de revisão só pelo revisor da OS (403).
- Só o revisor devolve um documento como revisão. O documento passa à categoria Revisão, com a observação; devolver de novo responde 409.
- Só o cargo ADMIN cria a OS com a trava ou muda a trava (403). Mandar o valor atual não exige ADMIN, para que o formulário completo continue salvando.
- Com a trava, a OS não vai para uma situação Concluída sem documento (409), mesmo pelo revisor.
- Pela rota genérica `POST /documento`, o documento da OS entra como Entrada.

**API**

| Rota | Permissão |
| :--- | :--- |
| `POST /os/:id/documentos` (`descricao`, `localizado`, `categoria`) | `DOCUMENTO` criar, e revisão só pelo revisor |
| `PUT /os/:id/documentos/:documentoId/revisao` (`observacao`) | `OS` ver, mais a regra por registro (revisor) |
| `POST /os`, `PUT /os/:id` | aceitam `exigeDocumento` (só o ADMIN muda) |
| `GET /os/:id` | documentos com a categoria, quem anexou e a observação |

**Rust** (`desktop/src-tauri/src/lib.rs`): `salvar_documento_rede_unc` ganhou `subpastas` opcional. A função pura `pasta_de_destino` sanitiza cada segmento, recusa vazio, `.` e `..` e confere que o destino continua dentro da base. Cinco testes novos.

**Desktop**
- `OsModal` (`desktop/src/pages/ordemServico/components/`): abas Dados (o formulário de antes, com a etapa da linha do tempo e a trava), Situação e tags, e Documentos. Cadastrada, a OS continua na modal, em edição, para anexar os documentos. Sem permissão de edição, o formulário fica só para leitura.
- `DocumentosOsPainel`: entrada, saída e revisão lado a lado, com "Anexar" por categoria, abrir o arquivo com o app padrão e "Devolver como revisão" para o revisor.
- O arquivo vai para `<cliente>\Servicos\<idProjeto> - <projeto>\OS<id>_<CATEGORIA>_<timestamp>_<nome original>`. OS antiga, sem projeto, usa `Servicos\OS <id> - <título>`.
- Saíram a página `CadastrarOrdemServico`, as rotas `cadastrar-os` e `editar-os` e a `OsDetalhesModal`.

## Consequências
- `.claude/rules/dominio.md` ganha as categorias, a regra do revisor para documentos e a trava.
- Mudar a OS de projeto no futuro deixaria os arquivos na pasta do projeto antigo: o caminho fica gravado em `Documento.localizado`.
- Se o título do projeto mudar, os próximos arquivos vão para uma pasta nova com o título novo; os antigos continuam onde estão.
- Excluir o documento continua por `DELETE /documento/:id`, que tira os vínculos. O arquivo na rede não é apagado.
