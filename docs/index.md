# Gestão de Escritório de Arquitetura

Bem-vindo à documentação oficial do sistema de **Gestão para Escritório de Arquitetura**.

## A Importância de um Programa de Gestão

A rotina de um escritório de arquitetura é naturalmente complexa. Lidar com múltiplos projetos simultâneos, prazos rigorosos, controle de orçamentos e uma quantidade massiva de arquivos pesados (plantas, modelos 3D, renderizações e contratos) exige extrema organização.

Sem um sistema de gestão centralizado, as informações se perdem em planilhas isoladas, e-mails ou pastas soltas em nuvem. Isso resulta em retrabalho, perda de prazos, dificuldade na comunicação interna e, em última instância, prejuízos financeiros. Um software sob medida traz clareza, automatiza fluxos e garante que o arquiteto foque no que importa: **projetar e encantar o cliente**.

## Dores Resolvidas por este Projeto

Este projeto foi idealizado para atacar os problemas mais comuns enfrentados no dia a dia dos arquitetos:

- **Desorganização de Arquivos:** Chega de perder a última versão do projeto. O sistema gerencia as mídias (plantas, renders) de forma atrelada a cada cliente/projeto.
- **Falta de Visão Global:** Painéis centralizados mostram exatamente em que etapa cada projeto está (Estudo Preliminar, Anteprojeto, Projeto Executivo, etc).
- **Gestão de Prazos e Entregáveis:** Controle claro do que precisa ser entregue, evitando atrasos que frustram o cliente.
- **Comunicação Descentralizada:** Mantém o histórico do projeto e os dados do cliente no mesmo ambiente em que os arquivos estão salvos.

## Solução de Arquitetura de Software Proposta

Para resolver esses problemas com a máxima eficiência, adotamos a filosofia **KISS** (*Keep It Simple, Stupid*). Fugimos de arquiteturas excessivamente complexas (como microsserviços prematuros) e optamos por um **Monolito Modular** robusto, moderno e de fácil manutenção.

Nossa *stack* tecnológica é composta por:

- **Frontend (Interface):** Desenvolvido em **React + Vite** com TypeScript. Oferece uma experiência de uso extremamente rápida (Single Page Application) e uma interface responsiva, construída com TailwindCSS.
- **Backend (API):** Desenvolvido em **NestJS** (Node.js). Um framework focado em arquitetura modular, que garante código limpo, testável e organizado para regras de negócio escaláveis.
- **Banco de Dados Relacional:** **MySQL**, orquestrado através do **Prisma ORM**, garantindo integridade, segurança e facilidade nas consultas e relacionamentos de dados (Clientes -> Projetos -> Arquivos).
- **Object Storage (Arquivos Pesados):** **MinIO** (S3 Compatible). Resolve a dor do armazenamento de imagens e plantas. Em vez de salvar arquivos direto no banco ou em disco de forma desorganizada, usamos um storage de objetos profissional.
- **Infraestrutura e Deploy:** Totalmente conteinerizado via **Docker e Docker Compose**, contando com configurações isoladas via Multi-stage builds para **Desenvolvimento** (com hot-reload) e **Produção** (otimizado via NGINX).

---
*Navegue pelo menu lateral para ver instruções de setup e outras documentações técnicas.*
