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

**Decisão (2026-12-13): *go*.** Segue com Tauri 2 + React; Flutter descartado (arquitetura §13).

**Critério go/no-go:** S1.1, S1.2 e S1.3 (parte Android) são **bloqueantes**: se algum não funcionar no aparelho real depois de um esforço razoável, é *no-go*. S1.4–S1.6 só pesam se exigirem gambiarra grande (ex.: TipTap inutilizável no WebView sem alternativa).

**Ordem de ataque (por risco):**

| Dia | Foco | Em paralelo |
|---|---|---|
| 1 | Esqueleto Tauri Android + S1.1 (deixar o teste de 30 min e de reinício rodando) | D1.1 |
| 2 | S1.2 + verificar S1.1 | S1.4 |
| 3 | S1.3 (desktop e Android) | D1.2 |
| 4 | S1.5, S1.6 (decide F1.4), F1.1 | D1.3 |
| 5 | F1.3, F1.2 (só lint e testes), decisão go/no-go | D1.3 |

**Pré-requisitos do usuário:** aparelho Android real com depuração USB; Android Studio/SDK/NDK; projeto no Google Cloud com tela de consentimento "Externo" e escopo `drive.file` (antes do dia 3); pacote offline pt-BR de reconhecimento de voz instalado (antes do dia 2); arquivo da Prancheta criado no Penpot.

### Spike (código descartável, em `spikes/`)

- [x] **S0 Esqueleto do spike** (pré-requisito de S1.1–S1.6) *(concluído em 2026-12-13)*
  - [x] criar `spikes/tauri` com `create-tauri-app` (TS, sem framework), rodando no desktop *(ping respondendo no desktop)*
  - [x] `tauri android init` + build e instalação no aparelho real *(`tauri android dev` no aparelho)*
  - [x] esqueleto de plugin Tauri em Kotlin (`spikes/tauri/plugins/ping`) chamado do frontend com um "ping" *(resposta do Kotlin no aparelho)*
  - Notas: o logcat mostra `E GPUAUX ... Null anb` em vermelho; é ruído do driver de GPU do aparelho, não do app.
  - Riscos: toolchain Android no Windows (NDK, JDK, variáveis de ambiente) costuma comer meio dia.
- [x] **S1.1 Alarme exato no Android**: plugin Kotlin com `setAlarmClock()`. *(passou em 2026-12-13)*
  - Dispara no minuto certo com a tela apagada há 30+ min
  - Dispara depois de reiniciar o celular
  - Funciona no seu aparelho real (anotar marca e modelo) *(aparelho de teste: Samsung SM-M156B, Android API 36)*
  - Tarefas:
    - [x] plugin `alarmes`: `agendar(id, quando, titulo)`, `cancelar(id)`, `listar()`, com `setAlarmClock()` + `BroadcastReceiver` que mostra notificação *(código pronto; registra a hora real do disparo para medir o atraso)*
    - [x] permissões: `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM`, `POST_NOTIFICATIONS`, pedido de ignorar otimização de bateria *(com tela de diagnóstico no spike)*
    - [x] persistir alarmes agendados (SharedPreferences no spike) e reagendar em `RECEIVE_BOOT_COMPLETED` *(vencidos com o aparelho desligado viram "perdido", sem cascata)*
    - [x] teste manual: tela apagada 30+ min, reinício, app fechado pelo multitarefa *(todos ✅; ver `spikes/tauri/RESULTADO-S1.1.md`)*
  - Decisão: lembrete toca como notificação comum; modo despertador removido (arquitetura §13).
  - Camada: `spikes/tauri/plugins/alarmes` (vira `plugins/android-alarmes` na A4.4)
  - Riscos: fabricantes com otimização agressiva (Xiaomi, Samsung); `USE_EXACT_ALARM` só é aceito para apps de alarme/calendário (ok, sem loja); o boot receiver não roda até o app ser aberto uma vez após a instalação.
- [x] **S1.2 Voz no Android**: plugin Kotlin com `SpeechRecognizer`. *(passou em 2026-12-13)*
  - Fala "dentista sexta às duas da tarde" e o texto chega ao frontend
  - Funciona em modo avião (pacote offline pt-BR instalado)
  - Mede a latência da fala até o texto
  - Tarefas:
    - [x] plugin `voz`: `ouvir()` com `EXTRA_PREFER_OFFLINE` e `pt-BR`, eventos de parcial/final/erro para o frontend *(dois motores para comparar: padrão e no aparelho)*
    - [x] permissão `RECORD_AUDIO` + mensagem quando não houver reconhecedor/pacote offline *(Android 13+: lista idiomas instalados e pede download do pt-BR)*
    - [x] medir latência (fim da fala → texto final) em 10 frases; testar em modo avião *(2 frases por motor, sem atraso perceptível; modo avião ✅. Ver `spikes/tauri/RESULTADO-S1.2.md`)*
  - Decisão: motor padrão do sistema; confiança do motor ignorada (arquitetura §13).
  - Notas: no Android o Tauri repassa ao Kotlin os comandos que o Rust não trata; o plugin de voz não tem comandos em Rust, só a lista para as permissões.
  - Camada: `spikes/tauri/plugins/voz`
  - Riscos: `SpeechRecognizer` precisa rodar na main thread; no Android 13+ o reconhecimento on-device (`createOnDeviceSpeechRecognizer`) pode se comportar diferente do padrão; Samsung pode usar outro motor como padrão.
- [~] **S1.3 OAuth Google Drive**: desktop (PKCE + loopback) e Android (Authorization API). *(desktop e Android ✅ em 2026-12-13; falta só a verificação do refresh token, que fecha na sprint 2. Não bloqueia o go/no-go)*
  - Grava e lê um arquivo numa pasta criada pelo app, nos dois
  - Confirma o comportamento do refresh token em "Teste" e "Em produção"
  - Tarefas:
    - [x] desktop: PKCE + navegador do sistema + servidor loopback em `127.0.0.1` (Rust ou plugin existente; avaliar dependência) *(`src-tauri/src/google.rs`, loopback com `std`; login ✅ em 2026-12-13)*
    - [x] desktop: criar pasta, gravar e ler arquivo via Drive REST (`drive.file`) *(✅ em 2026-12-13)*
    - [x] Android: plugin `google-auth` com Authorization API (Play Services) devolvendo access token *(✅; o token fica no Kotlin, Drive REST também em Kotlin)*
    - [x] Android: gravar e ler o mesmo arquivo *(✅; desktop e Android veem a mesma pasta com `drive.file`)*
    - [ ] publicar o app "Em produção" e confirmar que o refresh token não expira em 7 dias (verificação só fecha na sprint 2; registrar a data) *(primeiro login em Teste: 2026-12-13; conferir a expiração em 2026-12-20)*
    - [x] tokens no keystore (mesmo no spike, para validar o caminho: Windows Credential Manager / Android Keystore) *(desktop: Gerenciador de Credenciais ✅; Android: não precisa, o Play Services guarda a autorização)*
  - Camada: `spikes/tauri/plugins/google-auth` + `spikes/tauri/src-tauri`
  - Riscos: a Authorization API no Android não devolve refresh token da mesma forma que o desktop (pode exigir `serverAuthCode` ou re-autorização silenciosa); o teste de 7 dias não cabe na sprint.
- [x] **S1.4 SQLite no Tauri**: CRUD + 1 migração, no Android e no desktop. *(passou em 2026-12-13)*
  - [x] `tauri-plugin-sql` com uma tabela, CRUD pelo frontend e uma migração v2 (nova coluna) *(`SPIKE_SQL_V1=1` compila só com a v1 para testar a migração com dados)*
  - [x] rodar no desktop e no Android; conferir onde o arquivo do banco fica *(Windows e Android ✅, v1 → v2 com dados; arquivo em `app_config_dir()/spike.db`. Ver `spikes/tauri/RESULTADO-S1.4.md`)*
  - [x] testar transação pelo plugin (pool do sqlx) e decidir plugin vs. `rusqlite`; registrar em §13 *(plugin + comando Rust `executar_lote` para escritas atômicas; §13 em 2026-12-13)*
  - Camada: `spikes/tauri`
  - Riscos: baixo. Dúvida: plugin SQL do Tauri vs. `rusqlite` próprio (controle de transações para a camada de operações).
- [x] **S1.5 Pasta no Android (SAF)**: lê e escreve numa pasta escolhida pelo usuário. *(passou em 2026-12-13; listar pasta grande é lento: ~2,5 ms por arquivo)*
  - [x] plugin `saf`: `escolherPasta()` com `ACTION_OPEN_DOCUMENT_TREE` + permissão persistente *(código pronto em 2026-12-13)*
  - [x] `listar`, `ler`, `escrever`, `apagar` (mesma forma do `ProvedorArmazenamento`) *(código pronto; `DocumentsContract` direto, sem `DocumentFile`)*
  - [x] testar no aparelho e confirmar que a permissão sobrevive a reinício do app e do aparelho *(✅, inclusive depois de reiniciar o celular)*
  - [x] medir gravação e listagem com 100 e ~2.000 arquivos *(~60 ms por arquivo gravado; listar 2.300 arquivos: 5,6 s. Consequências para o sync em `spikes/tauri/RESULTADO-S1.5.md`)*
  - Camada: `spikes/tauri/plugins/saf`
  - Riscos: lentidão do `DocumentFile` com muitos arquivos (os logs vão gerar muitos).
- [x] **S1.6 Editor**: TipTap no WebView do Android, digitação fluida numa nota de ~5.000 palavras. *(passou em 2026-12-13)*
  - [x] TipTap com StarterKit + checklist numa página de ~5.000 palavras *(código pronto em 2026-12-13; medidor de latência por tecla na própria página)*
  - [x] digitar no meio e no fim do texto no aparelho real; teclado com autocorreção e sugestões (Gboard/Samsung) *(mediana 15–17 ms, p95 79–87 ms, IME sem problemas nos dois. Ver `spikes/tauri/RESULTADO-S1.6.md`)*
  - [x] montar a mesma página em React e em Svelte para alimentar F1.4 *(bundle gzip: React +74,7 KB, Svelte +13,5 KB, sobre 123,8 KB do TipTap)*
  - Camada: `spikes/tauri`
  - Riscos: composição de IME (teclados Android) no ProseMirror é fonte conhecida de bugs.
- [-] **S1.7 Servidor LAN**: movido para a sprint 7 como **L7.0** (2026-12-13). Não pesa no go/no-go.

### Fundação

- [x] **F1.1** Monorepo pnpm com `apps/app` e `packages/{dominio,parser,sync,cripto}`, com lint, formatação e testes (Vitest).
  - [x] `pnpm-workspace.yaml` com `apps/*`, `packages/*`, `plugins/*` *(`spikes/*` continua no workspace até a pasta ser apagada, porque o spike ainda é usado em 2026-12-20; §13)*
  - [x] pacotes TS puros com `tsconfig` base, Vitest e um teste de exemplo cada *(`tsconfig.base.json` estrito com `noUncheckedIndexedAccess`; pacotes exportam o próprio `.ts`, sem build)*
  - [x] lint e formatação: **Biome** *(uma dependência só; §13)*. `pnpm verificar` roda lint + typecheck + testes
  - [x] `apps/app` com Tauri + React *(compila: `cargo check`, typecheck e `vite build` ok; aberto no desktop com `pnpm --filter @prancheta/app tauri dev` em 2026-12-13. `tauri android init` fica para quando o app precisar rodar no celular)*
  - Riscos: com Flutter, a lógica de domínio vira Dart e os pacotes TS se perdem. Por isso F1.1 vem depois dos spikes bloqueantes (dia 4).
- [~] **F1.2** CI roda lint e testes dos pacotes. *(Builds de APK, Windows e AppImage movidos para a sprint 2 como **F2.0**, 2026-12-13.)*
  - [~] GitHub Actions: lint + testes dos pacotes em todo push *(`.github/workflows/ci.yml`: `biome ci`, typecheck e Vitest em Node 24; passos conferidos localmente em 2026-12-13. Falta ver a primeira execução verde no GitHub depois do push)*
- [x] **F1.3** Esquema SQLite v1 com UUIDv7, HLC por campo, apagamento lógico e ordem fracionária.
  - [x] SQL de migração v1 para as entidades de §3.2 (`espaco`, `area`, `tarefa`, `ocorrencia`, `evento`, `pagina`, `bloco`, `vinculo`, `anexo`, `fonte_calendario`) + tabela `operacao` *(`packages/dominio/sql/0001_esquema_v1.sql`; tabelas `STRICT`, sem foreign key, `DELETE` recusado por gatilho, `operacao` append-only; testado com o SQLite do Node)*
  - [x] `area_id` obrigatório (`NOT NULL`) em `tarefa`, `evento`, `pagina` e `fonte_calendario`; semente com as áreas Pessoal e Trabalho com **IDs fixos** (arquitetura §3.5)
  - [x] tabela `configuracao` (linha única, ID fixo, sincronizada) com `area_padrao_id` = Pessoal
  - [x] decidir onde guardar o HLC por campo (coluna JSON `hlc` por linha vs. tabela `campo_hlc`); registrar em §13 *(**coluna JSON**, 2026-12-13)*
  - [x] utilitários TS puros com testes: UUIDv7, HLC (gerar, comparar, receber), índice fracionário
  - Camada: `packages/dominio` (esquema) e `packages/sync` (HLC)
  - Fica para a sprint 2, com a camada de operações: registrar a migração no `tauri-plugin-sql` do `apps/app` e persistir o último HLC do aparelho.
- [x] **F1.4** Escolher React ou Svelte (registrar o motivo). *(**React**, 2026-12-13)*
  - [x] decidir com base em S1.6 (integração TipTap, tamanho do bundle, fluidez no Android); registrar em §13 *(digitação empatada; pesaram `@tiptap/react` com NodeViews, o ecossistema e a fluidez percebida)*
  - Temas não pesam na escolha: são variáveis CSS na raiz, iguais nos dois.

### Design (em paralelo, até 3 dias)

> **Temas (2026-12-13):** o visual é trocável por tema (arquitetura §12.1). As três direções dos *Rascunhos* no Penpot (Papel e caneta, Maré, Elétrico) viram os três temas do MVP, cada um com claro e escuro. As telas são desenhadas uma vez só, com tokens semânticos, e conferidas nos temas.

- [ ] **D1.1** Arquitetura de informação: lista de telas e navegação (texto).
  - [ ] lista de telas do MVP e navegação celular (abas) vs. desktop (barra lateral), em `docs/telas.md`
  - [ ] onde fica o **filtro de área** em cada tela (celular e desktop) e como ele mostra que está ativo (arquitetura §3.5)
- [ ] **D1.2** Tokens no Penpot com **temas**: `base` comum + `tema/<nome>/<modo>` para Papel e caneta, Maré e Elétrico, cada um claro e escuro (6 combinações), exportados para `design/tokens`.
  - [ ] `base`: paletas cruas dos 3 temas, tipografia (Atkinson Hyperlegible, até 5 tamanhos), espaçamento em múltiplos de 4, raios
  - [ ] lista fechada de tokens semânticos, igual em todos os temas (`cor.fundo`, `cor.superficie`, `cor.texto.principal`, `cor.texto.secundario`, `cor.acento`, `cor.atraso-suave`, `cor.perigo`…)
  - [ ] cores de área `cor.area.1`…`cor.area.N` (sugestão: 6), distinguíveis entre si e AA nos 6 temas/modos, nenhuma vermelha
  - [ ] modo claro de cada tema a partir dos *Rascunhos*; desenhar o modo escuro de cada um
  - [ ] temas e modos configurados no Penpot (alternar tema troca o arquivo inteiro)
  - [ ] em todos os 6: sem vermelho para atraso (princípio 2) e contraste AA conferido
  - [ ] exportar para `design/tokens` como JSON + variáveis CSS, um bloco por `[data-tema][data-modo]`
  - Riscos: 6 combinações multiplicam a conferência de contraste; se apertar, o modo escuro de um tema pode ficar para a sprint 2.
- [ ] **D1.3** Telas para celular e desktop: Hoje, Captura (texto + voz), Caixa de entrada, Detalhe da tarefa.
  - [ ] componentes e telas usam só tokens semânticos (nenhuma cor crua), para funcionarem em qualquer tema
  - [ ] componente **filtro de área** (Tudo / Pessoal / Trabalho / …) no topo das telas, com estado ativo evidente; marcador de área nos itens; seletor de área no cartão de confirmação e no detalhe
  - [ ] conferir cada tela pronta nos 3 temas (claro e escuro) antes de dar por feita
  - [ ] priorizar Caixa de entrada e Detalhe da tarefa (usados na sprint 2); Hoje e Captura podem fechar na sprint 2
  - Atenção: as telas da sprint 2 não estão no D1.3 e precisam ser desenhadas nesta sprint: lista de tarefas com Hoje/Esta semana/Algum dia, editor de recorrência (3 tipos), sugestão gentil de adiamento

---

## Sprint 2 — Tarefas

**Objetivo:** usar a Prancheta para as próprias tarefas no PC e no celular, ainda sem sync.

- [ ] **F2.0** CI gera APK (debug assinado), instalador Windows e AppImage. *(Veio da F1.2.)*
  - Riscos: build Android no CI é lento e chato de configurar; depende de `apps/app` existir.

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
- [ ] **T2.10** Como usuário, quero etiquetar tarefas com **tags** livres, que cruzam áreas.
  - *("Projetos simples" saiu em 2026-12-13: o agrupador maior agora é a Área, T2.12.)*
- [ ] **T2.11** Como usuário, quero **escolher o tema** (Papel e caneta, Maré, Elétrico) e o modo (sistema, claro, escuro), para deixar o app do meu jeito.
  - A troca é imediata, sem reiniciar. O modo "sistema" acompanha o claro/escuro do aparelho em tempo real.
  - A escolha fica nas preferências do aparelho, fora da sync (arquitetura §12.1). Tema padrão no primeiro uso: **Elétrico**, com o modo seguindo o sistema.
  - Nenhum componente com cor fixa: um teste ou lint falha se aparecer cor crua fora de `design/tokens`.
- [ ] **T2.12** Como usuário que usa o app para a vida pessoal e para o trabalho, quero separar tudo em **áreas** e **filtrar qualquer tela por área** (Tudo, só Pessoal, só Trabalho), para ver o meu dia de uma frente só ou de ambas.
  - O app já nasce com Pessoal e Trabalho; criar, renomear, escolher cor (da lista `cor.area.*`), definir apelidos e arquivar. Área não se apaga.
  - Toda tarefa tem exatamente uma área; não existe tarefa sem área. Trocar de área é editar um campo. Área não é tag.
  - Configuração **área padrão para itens novos**, de fábrica **Pessoal**, igual em todos os aparelhos (sincronizada). A área padrão não pode ser arquivada sem escolher outra.
  - Filtro no topo de todas as telas que existirem; global (vale para todas) e lembrado entre aberturas, por aparelho, fora da sync.
  - Tarefa nova nasce na área padrão (não na do filtro) e pode ser trocada antes de salvar. Se o filtro esconder a área em que foi salva, aparece o aviso "Salvo em <área>" com atalho para ver.
  - Filtro ativo fica evidente (nome e cor da área); nunca parece que algo sumiu.
  - Teste: filtro em Trabalho não impede lembrete de tarefa Pessoal (vale de verdade a partir da A4.4).
  - Arquivar uma área esconde seus itens de todos os filtros sem apagar nada; desarquivar traz de volta.
  - Teste: dois aparelhos novos que sincronizam ficam com uma Pessoal e uma Trabalho, não duas de cada.

---

## Sprint 3 — Sync + criptografia

**Objetivo:** a mesma tarefa aparece no celular e no PC, criptografada na nuvem.

- [ ] **Y3.1** Toda alteração gera uma operação com HLC no log local (testes de propriedade do merge).
- [ ] **Y3.2** Interface `ProvedorArmazenamento` + provedor **Pasta local**.
- [ ] **Y3.3** Provedor **Google Drive** (`drive.file`).
- [ ] **Y3.4** Como usuário, quero que alterações em campos diferentes do mesmo item, feitas offline em dois aparelhos, **não se percam**.
  - [ ] uma operação que chega **antes da criação do item** não se perde: o aparelho C lê o log de B (que renomeou a tarefa) antes do log de A (que a criou), e o título final é o de B. Caminhos: aplicar as operações de todos os logs ordenadas por HLC em cada rodada, ou guardar as de itens ainda desconhecidos numa tabela de pendentes até o item chegar. O merge por `UPDATE` condicional sozinho perde essa alteração em silêncio, porque `titulo`, `area_id` e `ordem` são `NOT NULL` e não há linha provisória *(revisão da F1.3)*
  - [ ] teste de propriedade: as mesmas operações aplicadas em qualquer ordem dão o mesmo banco
- [ ] **Y3.5** Como usuário, quando eu editar o mesmo campo em dois aparelhos offline, quero que a mais recente prevaleça e que a **outra fique no histórico**, com um aviso.
  - [ ] um aparelho com o **relógio muito adiantado** (ex.: data em 2030) não vence para sempre nem arrasta o relógio dos outros: `receber` do HLC tem um limite de desvio, e a operação além do limite gera aviso em vez de ser aplicada em silêncio *(revisão da F1.3; hoje `receber` aceita qualquer HLC)*
- [ ] **Y3.6** Como usuário, quero que meus dados na nuvem fiquem **criptografados** com minha senha.
- [ ] **Y3.7** Como usuário, quero uma **chave de recuperação** no onboarding.
- [ ] **Y3.8** Tabela `espaco` com `provedores[]` e um espaço padrão (sem interface de usuário para múltiplos espaços ainda). *(Tabela e espaço padrão com ID fixo já existem desde a F1.3; falta a interface `ProvedorArmazenamento` ligada a eles.)*
- [ ] **Y3.9** Sincronizar ao abrir o app, ao voltar ao primeiro plano e com um botão manual. Indicador de status discreto.

---

## Sprint 4 — Agenda + lembretes

**Objetivo:** compromissos com lembrete que **nunca** falha, e o Google Calendar visível.

- [ ] **A4.1** Como usuário, quero criar eventos com início, fim, dia inteiro e local.
  - Evento tem área (como a tarefa, T2.12) e a Agenda respeita o filtro de área.
- [ ] **A4.2** Como usuário, quero eventos recorrentes simples (diário, semanal, mensal, anual; RRULE básico).
- [ ] **A4.3** Visões de dia, semana e mês.
- [ ] **A4.4** Como usuário, quero **lembretes** em tarefas e eventos que disparem no horário exato, inclusive com o celular parado ou reiniciado.
  - Plugin de alarme da S1.1 promovido a código de produção.
  - Reagendamento idempotente após sync, boot e alterações.
  - Lembrete que venceu com o celular desligado ou reiniciando avisa ao religar, sem abrir o app: "Era para 14h05", sem vermelho; vários viram uma notificação só (arquitetura §7).
  - Funciona também antes do primeiro desbloqueio após reiniciar (`LOCKED_BOOT_COMPLETED`).
  - Lembretes disparam para todas as áreas, qualquer que seja o filtro (arquitetura §3.5).
- [ ] **A4.5** Como usuário, quero uma tela de **Diagnóstico de lembretes**, que mostre o que falta permitir e abra o ajuste certo.
- [ ] **A4.6** Como usuário, quero ver meu **Google Calendar** (via URL iCal secreta) na Agenda, somente leitura.
  - Cada fonte pode ter uma área (ex.: calendário do trabalho → Trabalho); seus eventos seguem o filtro.
- [ ] **A4.7** Notificações no desktop (com o app aberto ou na bandeja).

---

## Sprint 5 — Captura por voz + Hoje

**Objetivo:** apertar o microfone, falar e o item certo ser criado. Abrir o app e ver o dia.

- [ ] **C5.1** Parser pt-BR (`texto → RascunhoDeItem`) com 100+ casos de teste: datas relativas, horários, recorrências, frequência, lembrete, evento vs tarefa, **menção explícita de área**.
  - "#trabalho mandar relatório sexta" → área Trabalho, título sem a menção. Reconhece nome e apelidos da área. Sem menção, área padrão. Inferir área pelo conteúdo fica fora do MVP.
- [ ] **C5.2** Como usuário, quero **tocar no microfone, falar e ver um cartão de confirmação** editável antes de salvar.
  - O cartão sempre mostra a área (a mencionada no texto ou a padrão) e deixa trocar com um toque antes de salvar.
- [ ] **C5.3** Como usuário, quando o app não entender, quero que o texto **vá para a Caixa de entrada**, sem erro e sem perder nada.
  - Vai na área mencionada, se houver, senão na área padrão.
- [ ] **C5.4** A mesma linguagem natural na caixa de texto de captura (digitada).
- [ ] **C5.5** Atalho global de captura no desktop.
- [ ] **C5.6** "Compartilhar com Prancheta" no Android.
- [ ] **H5.1** Como usuário, quero a tela **Hoje**, com eventos do dia (locais + Google), tarefas de hoje, recorrências do dia e progresso dos hábitos.
  - Respeita o filtro de área: ver o dia só pessoal, só trabalho ou tudo.
- [ ] **H5.2** Limite sugerido de 3 prioridades.
- [ ] **H5.3** Agendar uma tarefa num horário, arrastando-a para a linha do tempo do dia.
- [ ] **H5.4** Busca global, respeitando o filtro de área (com atalho para buscar em Tudo).

---

## Sprint 6 — Caderno

**Objetivo:** guardar estudo, listas e ideias.

- [ ] **N6.1** Páginas em hierarquia (pai/filho), com reordenação.
  - Página nova nasce na área padrão; subpáginas seguem a raiz. O Caderno respeita o filtro de área.
- [ ] **N6.2** Editor rico: títulos, listas, checklists, negrito e itálico, links, citações, código.
- [ ] **N6.3** Merge por bloco no sync.
- [ ] **N6.4** Vínculos: mencionar tarefas, eventos e páginas dentro de uma página (`@`), com navegação.
- [ ] **N6.5** Busca no conteúdo das páginas.
- [ ] **N6.6** Anexar imagem a uma página (guardada no provedor do espaço).

---

## Sprint 7 — Sync LAN + robustez

**Objetivo:** sincronizar com o PC sem nuvem e confiar nos próprios dados.

- [ ] **L7.0** Servidor LAN: o desktop expõe HTTP na LAN e o celular faz GET/POST. *(Veio da S1.7.)*
  - [ ] servidor HTTP mínimo em Rust no desktop (escolher lib leve; questionar dependência)
  - [ ] confirmar firewall do Windows e permissão de rede local no Android (cleartext na LAN)
- [ ] **L7.1** Pareamento por QR code (desktop mostra, celular escaneia).
- [ ] **L7.2** Como usuário, com os dois aparelhos ligados na mesma rede, quero tocar em "Sincronizar com PC" e trocar os dados.
- [ ] **R7.1** Compactação de logs e snapshots.
- [ ] **R7.2** Exportar Markdown, JSON e ICS (tudo ou uma área). Importar JSON.
- [ ] **R7.3** Onboarding: senha, chave de recuperação, permissões do Android, escolha de provedor e de tema.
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

1. OneDrive + interface de usuário de múltiplos espaços (incluindo associar uma área a um espaço próprio)
2. Voz no desktop (whisper.cpp local)
3. Widget Android de captura
4. Revisão semanal guiada
5. Google Calendar via API e, depois, escrita
6. Diagramas e mapas mentais no Caderno (Excalidraw)
7. Sync LAN em segundo plano com descoberta automática
8. CRDT no Caderno
9. Modo foco / pomodoro
10. Temas criados pelo usuário (editor de cores com checagem de contraste e de atraso sem vermelho)
11. Filtro com várias áreas ao mesmo tempo (ex.: Pessoal + Estudo)
12. Silenciar uma área por horário (ex.: Trabalho fora do expediente), explícito e separado do filtro
13. Inferir a área pelo conteúdo da descrição, sem menção explícita (ex.: "reunião com o cliente" → Trabalho)
