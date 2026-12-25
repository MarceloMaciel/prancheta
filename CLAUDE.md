# Prancheta

App pessoal de organização (Tarefas, Agenda, Caderno) para quem tem dificuldade em se organizar. Hábitos e Lembretes têm tela própria, mas são visões sobre tarefas recorrentes, não entidades novas (arquitetura §3.6–§3.7). Tudo é separado por **áreas** (Pessoal, Trabalho, …), com filtro de área em todas as telas. Local-first, sem backend, sync pela nuvem do usuário ou pela rede local. Um **tema** só no MVP (Elétrico, claro e escuro), feito de tokens para que outros possam ser criados depois. Projeto de um dev solo. O MVP é só para testes do autor.

## Leia antes de trabalhar

- **[docs/arquitetura.md](docs/arquitetura.md)**: decisões técnicas e de produto. **São vinculantes.** Se algo precisar mudar, proponha e registre no §13.
- **[docs/backlog.md](docs/backlog.md)**: sprints, histórias e critérios de aceite. É a única fonte de tarefas.
- **[docs/ambiente.md](docs/ambiente.md)**: como preparar a máquina (Rust, Android SDK/NDK, variáveis, celular).

## Skills do projeto

| Quando | Skill |
|---|---|
| Começar ou fechar sprint, "o que faço agora?" | `planejar-sprint` |
| Implementar um item do backlog | `implementar-historia` |
| Antes de commit ou PR | `revisar-mudanca` (complementa `/code-review`) |
| Desenhar no Penpot | `penpot-prancheta` |

## Stack

Tauri 2 + TypeScript + React, SQLite, plugins Kotlin no Android, libsodium. Monorepo pnpm (`apps/`, `packages/`, `plugins/`, `spikes/`). Spike da sprint 1 deu *go* para o Tauri (Flutter descartado, arquitetura §13).

## Invariantes (nunca violar)

1. Toda escrita de dados passa pela camada de operações com HLC; nada de SQL de escrita direto.
2. Apagar é lógico (`apagadoEm`). IDs são UUIDv7 (exceção: ocorrências criadas pelo app, UUIDv5 determinístico, arquitetura §13).
3. Um aparelho nunca escreve nem apaga arquivos de outro aparelho no destino de sync.
4. Segredos só no keystore do sistema; nunca em código, banco, arquivo ou log. Conteúdo do usuário nunca em log.
5. Nenhuma rede além dos destinos configurados pelo usuário. Zero telemetria.
6. Recorrências perdidas não acumulam; atraso nunca é vermelho.
7. A captura (texto ou voz) nunca perde o que foi dito: na dúvida, vai para a Caixa de entrada.
8. Alarmes são recalculados de forma idempotente a partir do banco.

## Convenções

- **Idioma:** documentação, textos da interface, histórias e mensagens de commit em **pt-BR**. Código (identificadores) pode usar pt-BR para termos de domínio (`Tarefa`, `Ocorrencia`, `Espaco`).
- **Visual:** componentes usam só tokens semânticos de `design/tokens` (variáveis CSS); nenhuma cor crua no código. Toda tela tem que funcionar no claro e no escuro. Reutilize as classes comuns de botão, campo e cartão em vez de criar estilo próprio por tela (arquitetura §12.1).
- **Dependências:** questione cada uma nova (manutenção de projeto solo). Prefira poucas e bem mantidas; evite forks.
- **Testes:** a lógica de domínio, parser e sync em TS puro com Vitest. Comportamento do Android só é "verificado" depois de testado em aparelho real.
- **Servidores e processos longos:** não rode. Passe o comando para o usuário executar.
- **Commits:** só quando o usuário pedir.
