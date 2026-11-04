# ADR 001 — Configurações da Plataforma e Diretório de Documentos

**Status:** Aceito · **Data:** 2026-11-04

## Contexto

O diretório onde os documentos dos clientes são gravados estava fixo no código, em dois lugares: `REDE_UNC_BASE` no desktop (`documentos.service.ts`) e `REDE_CLIENTES_BASE` no Rust (`lib.rs`). Para trocar o servidor ou a pasta era preciso recompilar o app. Agora o caminho precisa ser editável, e só usuários com a permissão **ADMIN** podem alterá-lo.

## Opções consideradas

1. **Configuração local por máquina** (`localStorage` ou arquivo no Tauri): simples, mas cada estação poderia apontar para uma pasta diferente, e não há como garantir a restrição ADMIN.
2. **Configuração central no backend (chave/valor)**: um único valor para todo o escritório, com a permissão validada no servidor.

## Decisão

Adotar a opção **2**.

- **Banco**: o model `Configuracao` (`prisma/schema/Configuracao/Configuracao.prisma`) usa `chave` como PK e tem `valor`, `atualizadoEm` e `atualizadoPor`.
- **API**: o módulo `configuracao` expõe as rotas abaixo.

| Método | Rota | Acesso |
| :--- | :--- | :--- |
| `GET` | `/configuracao` | Qualquer usuário autenticado (JWT) |
| `GET` | `/configuracao/:chave` | Qualquer usuário autenticado (JWT) |
| `PUT` | `/configuracao/:chave` | Somente `ADMIN` (`JwtAuthGuard` + `AdminGuard`) |

  Só são aceitas as chaves declaradas em `CONFIGURACOES_PADRAO`. Hoje existe apenas `CAMINHO_DOCUMENTOS`. Enquanto não houver registro no banco, o backend devolve o valor padrão, que pode ser definido pela variável de ambiente `CAMINHO_DOCUMENTOS`.
- **Permissão**: o `AdminGuard` consulta o banco a cada requisição para verificar se `Permissao.name = 'ADMIN'`. Assim, uma permissão revogada vale imediatamente, sem depender do conteúdo do token.
- **Desktop**:
  - O ícone de engrenagem no rodapé da sidebar abre o modal **Configurações da Plataforma**. Usuários que não são ADMIN veem o valor apenas para leitura.
  - Antes de salvar, o comando Rust `verificar_diretorio` confirma que a pasta existe e está acessível.
  - O comando `salvar_documento_rede_unc` passou a receber `base_dir`. Ele valida que o caminho é absoluto (local ou UNC) e que não contém `..`.

## Consequências

- O caminho é consultado no backend a cada envio de documentos. Com o backend fora do ar, o upload também falha, como já acontecia com o registro do documento.
- Documentos já gravados continuam com o caminho completo antigo em `Documento.localizado`. Trocar o diretório não move os arquivos existentes.
- Novas configurações exigem apenas uma nova chave em `CONFIGURACOES_PADRAO` e um novo campo no modal.
- O seed (`npx prisma db seed`) cria a permissão `ADMIN` e vincula o usuário administrador a ela.
