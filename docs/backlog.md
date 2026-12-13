# Prancheta — Backlog do MVP

> Como usar: cada sprint tem um **objetivo** e **histórias** com critérios de aceite. No início de cada sprint, a skill `planejar-sprint` quebra as histórias em tarefas técnicas e atualiza este arquivo. A skill `implementar-historia` implementa uma história de cada vez.
>
> Status: `[ ]` a fazer · `[~]` em andamento · `[x]` feito · `[-]` cortado
>
> Referência técnica: [arquitetura.md](arquitetura.md)

---

## Sprint 1 — Fundação + spike

**Objetivo:** responder "Tauri aguenta?" com código descartável, e deixar a fundação pronta (monorepo, CI, modelo de dados, tokens de design).

**Decisão no fim da sprint:** *go* (segue com Tauri) ou *no-go* (troca para Flutter). Registrar em arquitetura.md §13.

### Spike (código descartável, em `spikes/`)

- [ ] **S1.1 Alarme exato no Android**: plugin Kotlin com `setAlarmClock()`.
  - Dispara no minuto certo com a tela apagada há 30+ min
  - Dispara depois de reiniciar o celular
  - Funciona no seu aparelho real (anotar marca e modelo)
- [ ] **S1.2 Voz no Android**: plugin Kotlin com `SpeechRecognizer`.
  - Fala "dentista sexta às duas da tarde" e o texto chega ao frontend
  - Funciona em modo avião (pacote offline pt-BR instalado)
  - Mede a latência da fala até o texto
- [ ] **S1.3 OAuth Google Drive**: desktop (PKCE + loopback) e Android (Authorization API).
  - Grava e lê um arquivo numa pasta criada pelo app, nos dois
  - Confirma o comportamento do refresh token em "Teste" e "Em produção"
- [ ] **S1.4 SQLite no Tauri**: CRUD + 1 migração, no Android e no desktop.
- [ ] **S1.5 Pasta no Android (SAF)**: lê e escreve numa pasta escolhida pelo usuário.
- [ ] **S1.6 Editor**: TipTap no WebView do Android, digitação fluida numa nota de ~5.000 palavras.
- [ ] **S1.7 Servidor LAN**: o desktop expõe HTTP na LAN e o celular faz GET/POST.

### Fundação

- [ ] **F1.1** Monorepo pnpm com `apps/app` e `packages/{dominio,parser,sync,cripto}`, com lint, formatação e testes (Vitest).
- [ ] **F1.2** CI gera APK, instalador Windows e AppImage.
- [ ] **F1.3** Esquema SQLite v1 com UUIDv7, HLC por campo, apagamento lógico e ordem fracionária.
- [ ] **F1.4** Escolher React ou Svelte (registrar o motivo).

### Design (em paralelo, até 2 dias)

- [ ] **D1.1** Arquitetura de informação: lista de telas e navegação (texto).
- [ ] **D1.2** Tokens no Penpot (cores, tipografia, espaçamentos, raios, claro e escuro), exportados para `design/tokens`.
- [ ] **D1.3** Telas para celular e desktop: Hoje, Captura (texto + voz), Caixa de entrada, Detalhe da tarefa.

---

## Sprint 2 — Tarefas

**Objetivo:** usar a Prancheta para as próprias tarefas no PC e no celular, ainda sem sync.

- [ ] **T2.1** Como usuário, quero criar, editar, concluir e apagar tarefas, para registrar o que preciso fazer.
  - Concluir tem desfazer. Apagar é lógico.
- [ ] **T2.2** Como usuário, quero uma **Caixa de entrada**, para jogar coisas lá sem decidir nada.
- [ ] **T2.3** Como usuário, quero dizer **quando** pretendo fazer (Hoje / Esta semana / Algum dia) sem precisar de data.
- [ ] **T2.4** Como usuário, quero dar **prazo** a uma tarefa, para saber o limite.
- [ ] **T2.5** Como usuário, quero tarefas **recorrentes de data fixa** (conta de luz todo dia 10).
- [ ] **T2.6** Como usuário, quero tarefas **recorrentes após conclusão** (trocar escova 3 meses depois).
- [ ] **T2.7** Como usuário, quero tarefas **recorrentes por frequência** (louça 5x/semana), com o progresso visível.
- [ ] **T2.8** Como procrastinador, quero que **recorrências perdidas não acumulem**, para não me sentir soterrado.
  - Teste: ficar 3 dias sem abrir o app mostra uma louça, e não três.
- [ ] **T2.9** Como procrastinador, quero **adiar** uma tarefa e, a partir do 3º adiamento, receber uma sugestão gentil (quebrar, mover para Algum dia ou apagar).
- [ ] **T2.10** Como usuário, quero organizar tarefas com tags ou projetos simples.

---

## Sprint 3 — Sync + criptografia

**Objetivo:** a mesma tarefa aparece no celular e no PC, criptografada na nuvem.

- [ ] **Y3.1** Toda alteração gera uma operação com HLC no log local (testes de propriedade do merge).
- [ ] **Y3.2** Interface `ProvedorArmazenamento` + provedor **Pasta local**.
- [ ] **Y3.3** Provedor **Google Drive** (`drive.file`).
- [ ] **Y3.4** Como usuário, quero que alterações em campos diferentes do mesmo item, feitas offline em dois aparelhos, **não se percam**.
- [ ] **Y3.5** Como usuário, quando eu editar o mesmo campo em dois aparelhos offline, quero que a mais recente prevaleça e que a **outra fique no histórico**, com um aviso.
- [ ] **Y3.6** Como usuário, quero que meus dados na nuvem fiquem **criptografados** com minha senha.
- [ ] **Y3.7** Como usuário, quero uma **chave de recuperação** no onboarding.
- [ ] **Y3.8** Tabela `espaco` com `provedores[]` e um espaço padrão (sem interface de usuário para múltiplos espaços ainda).
- [ ] **Y3.9** Sincronizar ao abrir o app, ao voltar ao primeiro plano e com um botão manual. Indicador de status discreto.

---

## Sprint 4 — Agenda + lembretes

**Objetivo:** compromissos com lembrete que **nunca** falha, e o Google Calendar visível.

- [ ] **A4.1** Como usuário, quero criar eventos com início, fim, dia inteiro e local.
- [ ] **A4.2** Como usuário, quero eventos recorrentes simples (diário, semanal, mensal, anual; RRULE básico).
- [ ] **A4.3** Visões de dia, semana e mês.
- [ ] **A4.4** Como usuário, quero **lembretes** em tarefas e eventos que disparem no horário exato, inclusive com o celular parado ou reiniciado.
  - Plugin de alarme da S1.1 promovido a código de produção.
  - Reagendamento idempotente após sync, boot e alterações.
- [ ] **A4.5** Como usuário, quero uma tela de **Diagnóstico de lembretes**, que mostre o que falta permitir e abra o ajuste certo.
- [ ] **A4.6** Como usuário, quero ver meu **Google Calendar** (via URL iCal secreta) na Agenda, somente leitura.
- [ ] **A4.7** Notificações no desktop (com o app aberto ou na bandeja).

---

## Sprint 5 — Captura por voz + Hoje

**Objetivo:** apertar o microfone, falar e o item certo ser criado. Abrir o app e ver o dia.

- [ ] **C5.1** Parser pt-BR (`texto → RascunhoDeItem`) com 100+ casos de teste: datas relativas, horários, recorrências, frequência, lembrete, evento vs tarefa.
- [ ] **C5.2** Como usuário, quero **tocar no microfone, falar e ver um cartão de confirmação** editável antes de salvar.
- [ ] **C5.3** Como usuário, quando o app não entender, quero que o texto **vá para a Caixa de entrada**, sem erro e sem perder nada.
- [ ] **C5.4** A mesma linguagem natural na caixa de texto de captura (digitada).
- [ ] **C5.5** Atalho global de captura no desktop.
- [ ] **C5.6** "Compartilhar com Prancheta" no Android.
- [ ] **H5.1** Como usuário, quero a tela **Hoje**, com eventos do dia (locais + Google), tarefas de hoje, recorrências do dia e progresso dos hábitos.
- [ ] **H5.2** Limite sugerido de 3 prioridades.
- [ ] **H5.3** Agendar uma tarefa num horário, arrastando-a para a linha do tempo do dia.
- [ ] **H5.4** Busca global.

---

## Sprint 6 — Caderno

**Objetivo:** guardar estudo, listas e ideias.

- [ ] **N6.1** Páginas em hierarquia (pai/filho), com reordenação.
- [ ] **N6.2** Editor rico: títulos, listas, checklists, negrito e itálico, links, citações, código.
- [ ] **N6.3** Merge por bloco no sync.
- [ ] **N6.4** Vínculos: mencionar tarefas, eventos e páginas dentro de uma página (`@`), com navegação.
- [ ] **N6.5** Busca no conteúdo das páginas.
- [ ] **N6.6** Anexar imagem a uma página (guardada no provedor do espaço).

---

## Sprint 7 — Sync LAN + robustez

**Objetivo:** sincronizar com o PC sem nuvem e confiar nos próprios dados.

- [ ] **L7.1** Pareamento por QR code (desktop mostra, celular escaneia).
- [ ] **L7.2** Como usuário, com os dois aparelhos ligados na mesma rede, quero tocar em "Sincronizar com PC" e trocar os dados.
- [ ] **R7.1** Compactação de logs e snapshots.
- [ ] **R7.2** Exportar Markdown, JSON e ICS. Importar JSON.
- [ ] **R7.3** Onboarding: senha, chave de recuperação, permissões do Android, escolha de provedor.
- [ ] **R7.4** Bloqueio por PIN ou biometria (opcional).
- [ ] **R7.5** Testes de cenários de conflito com 3 aparelhos.

---

## Sprint 8 — Polimento e uso real

**Objetivo:** usar a Prancheta no dia a dia por uma semana sem voltar para outro app.

- [ ] **P8.1** Uma semana de *dogfooding*: anotar todo atrito em `docs/atritos.md`.
- [ ] **P8.2** Corrigir os 10 piores atritos.
- [ ] **P8.3** Desempenho: abertura a frio < 1,5 s no celular; captura até salvar < 2 s.
- [ ] **P8.4** Empacotamento final (APK assinado, instalador Windows, AppImage).
- [ ] **P8.5** Revisão de segurança: nenhum segredo em log, chaves no keystore, rede só para os destinos permitidos.

---

## Pós-MVP (ideias priorizadas)

1. OneDrive + interface de usuário de múltiplos espaços
2. Voz no desktop (whisper.cpp local)
3. Widget Android de captura
4. Revisão semanal guiada
5. Google Calendar via API e, depois, escrita
6. Diagramas e mapas mentais no Caderno (Excalidraw)
7. Sync LAN em segundo plano com descoberta automática
8. CRDT no Caderno
9. Modo foco / pomodoro
