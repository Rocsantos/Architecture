# Agente Especialista: Desktop App (Arch)

Este arquivo define as diretrizes, padrões técnicos e restrições para agentes de IA atuando no subprojeto **Desktop App** ([`/desktop`](file:///d:/arch/desktop)).

---

## 1. Escopo e Responsabilidades
- **Domínio**: Aplicativo desktop nativo para o escritório de arquitetura, integração com o sistema operacional do usuário, manipulação de arquivos locais/redes e sincronização em segundo plano.
- **Localização**: Diretório [`/desktop`](file:///d:/arch/desktop).
- **Papel na Arquitetura**: Atua como o cliente rico e agente local da plataforma, oferecendo acesso direto a pastas de projetos e execução contínua no System Tray.

---

## 2. Stack Tecnológica
- **Framework Desktop**: [Tauri](https://tauri.app/) (v1/v2).
- **Core Nativo (Backend do App)**: Rust.
- **Comunicação com API**: Cliente HTTP assíncrono consumindo a API do NestJS ([`arch-backend`](file:///d:/arch/backend) na porta configurada, padrão `3001`).

---

## 3. Diretrizes de Execução em Segundo Plano (System Tray & Janelas)
1. **Comportamento no System Tray**:
   - O aplicativo deve inicializar ou manter um ícone no System Tray do Windows.
   - O menu do tray deve conter no mínimo:
     - "Abrir / Exibir Painel"
     - "Status de Sincronização"
     - "Sair" (encerramento definitivo do processo).
2. **Ciclo de Vida da Janela**:
   - **Nunca encerre o processo ao fechar a janela**.
   - No evento de fechamento da janela (`WindowEvent::CloseRequested`), intercepte a ação e execute `window.hide()` em vez de finalizar a aplicação.
   - Isso garante que observadores de pastas, tarefas de sincronização e o agente local permaneçam operacionais.

---

## 4. Diretrizes do Core Rust & Tauri Commands
1. **Manipulação de Sistema de Arquivos e Redes (UNC)**:
   - Escritórios de arquitetura utilizam volumes de rede compartilhados via caminhos UNC (ex.: `\\servidor\projetos\projeto_x\plantas`).
   - **Regra Absoluta**: Toda operação de I/O em disco, varredura de diretórios, leitura/escrita de arquivos pesados ou interação com caminhos UNC **deve ser executada no lado Rust** via Tauri Commands (`#[tauri::command]`).
   - **Proibido bloquear a thread principal**: Use processamento assíncrono (`tokio` ou `tauri::async_runtime::spawn`) no Rust para evitar travamento da Webview.
2. **Tipagem e Contratos**:
   - Mantenha os tipos de payload sincronizados entre Rust e TypeScript.
   - Trate erros de forma explícita retornando `Result<T, String>` ou tipos customizados serializáveis para a UI.

---

## 5. Diretrizes do Frontend (React + Tailwind)
1. **Responsividade e Fluidez**:
   - Construa componentes leves, modulares e focados na usabilidade rápida do arquiteto.
   - Adote estados de carregamento (skeletons/spinners) durante invocações de Tauri Commands de longa duração.
2. **Consumo da API NestJS**:
   - Isole as chamadas à API em serviços ou hooks dedicados (ex.: `useApi`, `useProjects`).
   - Trate cenários em que o backend central estiver temporariamente indisponível (modo offline amigável).

---

## 6. Segurança e Permissões Tauri
- Siga o princípio do menor privilégio na configuração do Tauri (`tauri.conf.json` / `capabilities`):
  - Ative apenas as permissões de escopo de arquivo e APIs necessárias.
  - Valide caminhos de diretório recebidos da interface antes de acessá-los no Rust para mitigar riscos de path traversal.

---

## 7. Princípio KISS
- Mantenha a interface limpa e intuitiva.
- Evite complexidade excessiva de gerenciamento de estado quando Context API ou Zustand suprirem a necessidade.
- Rust deve focar no que exige performance e acesso nativo; regras puramente visuais ficam no React.
