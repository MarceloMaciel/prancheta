# Prancheta — Backlog do MVP

> Como usar: cada sprint tem um **objetivo** e **histórias** com critérios de aceite. No início de cada sprint, a skill `planejar-sprint` quebra as histórias em tarefas técnicas e atualiza este arquivo. A skill `implementar-historia` implementa uma história de cada vez.
>
> Status: `[ ]` a fazer · `[~]` em andamento · `[x]` feito · `[-]` cortado
>
> Referência técnica: [arquitetura.md](arquitetura.md)

---

## Pendências do autor

Só o que depende do autor: decisões ainda não tomadas e ações que ninguém mais pode fazer. **Toda decisão importante adiada entra aqui**, com o prazo ou o momento em que passa a fazer falta. Ao resolver: marcar `[x]` com a data e registrar a decisão no item de origem (e no §13 da arquitetura, se for técnica).

### Ações

- [ ] **Copiar a chave de assinatura do Android** (`%USERPROFILE%\.android\debug.keystore`) para um lugar seguro e privado, nunca no repositório. Sem ela, o app do celular só se atualiza desinstalando, o que apaga as tarefas. *Quando: o quanto antes; no máximo, antes de formatar ou trocar de PC.*
- [ ] **Conferir o login do Drive** sem novo login (S2.1). *Quando: a partir de 2027-01-02; antes da Y3.3.*
- [ ] **Passar pelos roteiros da sprint 2** que pedem mais do que ver a tela: tags (T2.10), nota ao concluir e TalkBack (T2.13), virada do dia (T2.8). As telas em geral já foram conferidas em 2026-12-25. *Quando: para fechar a sprint 2.*
- [ ] **Rodar o workflow Instaladores** no GitHub e abrir o app instalado no Windows (F2.0). *Quando: depois de decidir sobre o APK, abaixo.*

### Decisões

- [ ] **APK pelo GitHub (F2.0): agora ou só na P8.4?** Agora exige pôr a chave de testes como segredo do GitHub. *Recomendação: P8.4; até lá, o APK sai do PC.* *Quando: para fechar a F2.0.*
- [ ] **Troca para a chave de assinatura definitiva (P8.4).** Exige desinstalar o app do celular, então a sync (sprint 3) ou exportar e importar (R7.2) tem que estar pronta e testada antes. *Quando: P8.4.*
- [ ] **Distribuir o app?** Hoje o MVP é só do autor. Se sim: chave definitiva, projeto "Externo" no Google e publicar as páginas de `site/` (arquitetura §9). *Quando: depois do MVP.*
- [ ] **Rotina (H5.8):** a que horas começa cada parte do dia; horário do aviso por aparelho ou sincronizado; o que acontece com o item da manhã quando chega a tarde (*proposta: fica recolhido, sem marca, até o fim do dia*). *Quando: início da sprint 5.*
- [ ] **Tags com `#` na captura (C5.1):** como diferenciar de área (`#trabalho`) e como escrever tag com espaço. *Quando: início da sprint 5.*
- [ ] **Hábitos (H5.5):** precisa de um jeito de esconder um hábito da tela? *Proposta: não no MVP.* *Quando: início da sprint 5.*
- [ ] **Compromisso ligado a hábito (H5.6):** vale também para eventos do Google Calendar? *Proposta: sim, a ligação é local.* *Quando: início da sprint 5.*
- [ ] **Tamanho máximo de anexo (N6.7).** *Proposta: 10 MB por arquivo.* *Quando: início da sprint 6.*

---

## Sprint 1 — Fundação + spike

**Status: fechada em 2026-12-13.** Spike e fundação entregues; *go* para o Tauri. Ficaram o refresh token da S1.3 (conferência marcada para 2026-12-20) e o design (D1.1, o restante da D1.2 e a D1.3), que passam para a sprint 2.

**Retro:**
- Funcionou: atacar primeiro o código nativo no aparelho real. Os três bloqueantes passaram cedo, e os resultados medidos (`RESULTADO-S1.x.md`) viraram decisões concretas no §13 (log por rodada de sync, `executar_lote`, React).
- Travou: o design ficou para trás. Só os tokens do Elétrico saíram (claro e escuro), sem lista de telas nem telas no Penpot. Além disso, o teste de 7 dias do refresh token não cabe numa sprint de uma semana.
- Muda na próxima: o design da sprint 2 vem antes da interface do mesmo dia (dias 1–3), e a camada de operações vem antes de qualquer tela. Uma tela sem desenho usa o layout mais simples possível com tokens semânticos, em vez de esperar o Penpot.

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
- [-] **S1.3 OAuth Google Drive**: desktop (PKCE + loopback) e Android (Authorization API). *(desktop e Android ✅ em 2026-12-13. A verificação do refresh token passou para a sprint 2 como **S2.1**. Não bloqueou o go/no-go)*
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
- [x] **F1.2** CI roda lint e testes dos pacotes. *(Builds de APK, Windows e AppImage movidos para a sprint 2 como **F2.0**, 2026-12-13.)*
  - [x] GitHub Actions: lint + testes dos pacotes em todo push *(`.github/workflows/ci.yml`: `biome ci`, typecheck e Vitest em Node 24; primeira execução verde no GitHub em 2026-12-13, 24 s, 36 testes)*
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

> **Temas (2026-12-13):** o visual é trocável por tema (arquitetura §12.1). As três direções dos *Rascunhos* no Penpot (Papel e caneta, Maré, Elétrico) viram os três temas do MVP, cada um com claro e escuro. As telas são desenhadas uma vez só, com tokens semânticos, e conferidas nos temas. **Revisto em 2026-12-25: o MVP fica só com o Elétrico, claro e escuro (arquitetura §13).**

- [-] **D1.1** Arquitetura de informação: lista de telas e navegação (texto). *(não começou; passou para a sprint 2 como **D2.1**, 2026-12-13)*
  - [ ] lista de telas do MVP e navegação celular (abas) vs. desktop (barra lateral), em `docs/telas.md`
  - [ ] onde fica o **filtro de área** em cada tela (celular e desktop) e como ele mostra que está ativo (arquitetura §3.5)
- [-] **D1.2** *(em parte: `base` e Elétrico claro e escuro exportados para `design/tokens`, com `cor.area.1`…`6`; Papel e caneta e Maré passaram para a sprint 2 como **D2.2**, 2026-12-13)* Tokens no Penpot com **temas**: `base` comum + `tema/<nome>/<modo>` para Papel e caneta, Maré e Elétrico, cada um claro e escuro (6 combinações), exportados para `design/tokens`.
  - [ ] `base`: paletas cruas dos 3 temas, tipografia (Atkinson Hyperlegible, até 5 tamanhos), espaçamento em múltiplos de 4, raios
  - [ ] lista fechada de tokens semânticos, igual em todos os temas (`cor.fundo`, `cor.superficie`, `cor.texto.principal`, `cor.texto.secundario`, `cor.acento`, `cor.atraso-suave`, `cor.perigo`…)
  - [ ] cores de área `cor.area.1`…`cor.area.N` (sugestão: 6), distinguíveis entre si e AA nos 6 temas/modos, nenhuma vermelha
  - [ ] modo claro de cada tema a partir dos *Rascunhos*; desenhar o modo escuro de cada um
  - [ ] temas e modos configurados no Penpot (alternar tema troca o arquivo inteiro)
  - [ ] em todos os 6: sem vermelho para atraso (princípio 2) e contraste AA conferido
  - [ ] exportar para `design/tokens` como JSON + variáveis CSS, um bloco por `[data-tema][data-modo]`
  - Riscos: 6 combinações multiplicam a conferência de contraste; se apertar, o modo escuro de um tema pode ficar para a sprint 2.
- [-] **D1.3** *(nenhuma tela no repositório; passou para a sprint 2 como **D2.3**, 2026-12-13)* Telas para celular e desktop: Hoje, Captura (texto + voz), Caixa de entrada, Detalhe da tarefa.
  - [ ] componentes e telas usam só tokens semânticos (nenhuma cor crua), para funcionarem em qualquer tema
  - [ ] componente **filtro de área** (Tudo / Pessoal / Trabalho / …) no topo das telas, com estado ativo evidente; marcador de área nos itens; seletor de área no cartão de confirmação e no detalhe
  - [ ] conferir cada tela pronta nos 3 temas (claro e escuro) antes de dar por feita
  - [ ] priorizar Caixa de entrada e Detalhe da tarefa (usados na sprint 2); Hoje e Captura podem fechar na sprint 2
  - Atenção: as telas da sprint 2 não estão no D1.3 e precisam ser desenhadas nesta sprint: lista de tarefas com Hoje/Esta semana/Algum dia, editor de recorrência (3 tipos), sugestão gentil de adiamento

---

## Sprint 2 — Tarefas

**Objetivo:** usar a Prancheta para as próprias tarefas no PC e no celular, ainda sem sync.

**Período:** 2026-12-14 a 2026-12-18 (+ conferência da S2.1 em 2026-12-20).

**Ordem de ataque (por risco):**

| Dia | Foco | Em paralelo (design) |
|---|---|---|
| 1 | O2.0 inteira: `executar_lote`, migração no app, HLC persistido, `tauri android init` e app no aparelho | D2.1 |
| 2 | Domínio e operações de T2.1 e T2.12; início do domínio de recorrência (T2.5–T2.8) | D2.2, D2.3 (lista e detalhe) |
| 3 | Recorrência no domínio (T2.5–T2.8), TS puro com testes | D2.3 (recorrência, adiamento, áreas) |
| 4 | Interface: lista, detalhe, Caixa de entrada, quando, prazo, filtro de área, temas (T2.1–T2.4, T2.11, T2.12) | D2.4 |
| 5 | Interface de recorrência e adiamento (T2.5–T2.9); verificação no aparelho real | D2.4 |

**Capacidade (2026-12-13):** a sprint passa de 5 dias (~6,5 dias de código, mais o design). O autor decidiu **não cortar nada** e aceitar o atraso. Se a sprint atrasar, F2.0 e T2.10 ficam por último.

**Acréscimo (2026-12-17):** entra a **T2.13** (nota ao concluir, ~1 dia), por último junto de F2.0 e T2.10. Ela muda o "concluir" da T2.1 (toda conclusão gera ocorrência), por isso fica nesta sprint e não depois. A T2.5 e a T2.6 ganham um critério pequeno cada, preparando lembretes e hábitos (arquitetura §3.6–§3.8).

- [~] **S2.1** Conferir o refresh token do Google no desktop. *(Veio da S1.3.)*
  - [-] em 2026-12-20, gravar/ler no Drive sem novo login no projeto em "Teste" *(não foi feita; perdeu o sentido com a troca de projeto)*
  - [x] trocar o projeto "Externo" por um do tipo **Pessoal**, sem publicação nem expiração de 7 dias *(2026-12-25, §13; gravar e ler ✅ no desktop e no Android)*
  - [ ] em **2027-01-02** ou depois, abrir o spike no desktop e gravar/ler no Drive **sem novo login** (login no projeto Pessoal: 2026-12-25)
  - [ ] registrar o resultado em `spikes/tauri/RESULTADO-S1.3.md`
  - Camada: `spikes/tauri`
  - Riscos: se o token expirar mesmo no projeto Pessoal, a Y3.3 precisa de um plano B.

- [x] **O2.0** Camada de operações local: toda escrita grava a linha e a operação com HLC numa transação (invariante 1). *(Veio da F1.3. Não é história de usuário: é a base de todas as histórias desta sprint. A Y3.1 fica com o log em arquivo e os testes de propriedade do merge.)*
  - [x] `tauri-plugin-sql` no `apps/app` com a migração `0001_esquema_v1.sql` registrada; conferir no desktop
  - [x] comando Rust `executar_lote([{sql, args}])` numa transação do sqlx sobre o pool do plugin (portar do spike S1.4)
  - [x] `aparelhoId` gerado no primeiro uso e guardado como preferência do aparelho; último HLC persistido, para o relógio nunca voltar depois de reiniciar
  - [x] `packages/sync`: montar o lote de uma alteração (`UPDATE` condicional por campo com `json_extract(hlc, …)` + `INSERT` em `operacao`), testado com o SQLite do Node
  - [x] fachada `escrever(entidade, id, mudancas)` no app; leituras num módulo separado; check no `pnpm verificar` que falha com `INSERT`/`UPDATE` fora da camada
  - [x] `tauri android init` no `apps/app`; app abre no aparelho e grava/lê uma tarefa de teste
  - Camada: `packages/sync`, `packages/dominio`, `apps/app/src-tauri`
  - Verificado em 2026-12-13 no Windows e no Android (Samsung SM-M156B): grava, lê, apaga e mantém aparelho, HLC e dados depois de reiniciar.
  - Riscos: é a fundação das outras histórias; se atrasar, a sprint atrasa junto. Dependências novas no Rust: `tauri-plugin-sql` e `sqlx` (já avaliadas no spike).

### Design (em paralelo, dias 1–5)

- [ ] **D2.1** Arquitetura de informação em `docs/telas.md`. *(Veio da D1.1.)*
  - [ ] lista de telas do MVP; navegação no celular (abas) e no desktop (barra lateral)
  - [ ] onde fica o filtro de área em cada tela e como ele mostra que está ativo
  - [x] onde ficam Ajustes (tema, áreas, área padrão) *(celular: botão no topo do Hoje; desktop: rodapé da barra lateral; 2026-12-13)*
- [-] **D2.2** Tokens de Papel e caneta e Maré, claro e escuro, no Penpot e em `design/tokens`. *(Veio da D1.2. Cortada em 2026-12-25: o MVP tem só o Elétrico, arquitetura §13.)*
  - [ ] mesma lista de tokens semânticos do Elétrico, incluindo `cor.area.1`…`6`
  - [ ] AA e nada de vermelho para atraso nos 4 novos pares tema/modo
  - [ ] exportar JSON + blocos `[data-tema][data-modo]` em `tokens.css`
- [x] **D2.3** Telas da sprint 2, celular e desktop, só com tokens semânticos. *(Veio da D1.3, sem Hoje e Captura. Concluída em 2026-12-13.)*
  - [x] lista de tarefas (Hoje / Esta semana / Algum dia), Caixa de entrada, Detalhe da tarefa *(lista: padrão, vazio, filtrada, Algum dia aberto no celular; padrão no desktop. Filtrada e vazio do desktop vão direto para o código)*
  - [x] componente filtro de área, marcador de área e seletor de área
  - [x] editor de recorrência (3 tipos) e progresso da frequência (3/5) *(componente Folha · Repetir; 3/5 no item da lista e no detalhe)*
  - [x] sugestão gentil de adiamento
  - [x] Ajustes: tema e modo; áreas (criar, renomear, cor, apelidos, arquivar) e área padrão *(a escolha de tema saiu em 2026-12-25; fica só o modo)*
  - [x] conferir cada tela nos temas que já existirem *(Elétrico claro e escuro, o único tema do MVP)*
- [ ] **D2.4** Telas da sprint 3 (design uma sprint à frente): onboarding de senha e chave de recuperação, indicador de sync, aviso de conflito com histórico. Hoje e Captura ficam para o design da sprint 4 (código na 5).

### Histórias

- [~] **F2.0** CI gera APK (debug assinado), instalador Windows e AppImage. *(Veio da F1.2.)*
  - [x] workflow manual (`workflow_dispatch`) com os 3 builds e os artefatos anexados *(`.github/workflows/instaladores.yml`, 2026-12-25. Os comandos do Windows (instalador de 2,3 MB) e do Android (APK de 8,6 MB, assinado) passaram na máquina do autor; o AppImage só pode ser testado no GitHub)*
  - [ ] keystore de debug como segredo do GitHub (nunca no repositório) *(o workflow já usa `ANDROID_DEBUG_KEYSTORE_BASE64`; falta criar o segredo, passo a passo em `docs/ambiente.md` §8)*
  - [ ] primeira execução verde no GitHub, com os 3 arquivos anexados
  - [ ] instalar o APK por cima do app no aparelho (os dados continuam lá) e abrir o app instalado no Windows
  - Camada: `.github/workflows`
  - Riscos: build Android no CI é lento e chato de configurar.

- [~] **F2.1** Incluir a fonte **Atkinson Hyperlegible** no app. *(Achado em 2026-12-25: os tokens pedem a fonte, mas nenhum arquivo dela vai no app; sem ela instalada no aparelho, aparece a fonte do sistema.)*
  - [x] arquivos `woff2` (400 e 700) no repositório, com a licença; nada baixado em tempo de execução (invariante 5) *(`apps/app/public/fontes`, 2026-12-25: conjunto `latin` do pacote npm `@fontsource/atkinson-hyperlegible` 5.3.1, com o hash conferido, sem virar dependência)*
  - [x] `@font-face` carregado antes das telas; conferir o peso 600 usado em `estilo.css`, que a fonte não tem *(`preload` no `index.html` e `font-display: block`; o 600 da prévia do editor Repetir virou o token de negrito)*
  - [x] a fonte tem todos os acentos do pt-BR e os sinais usados nos textos do app *(conferido na tabela de caracteres dos dois arquivos)*
  - [ ] conferir no desktop e no aparelho se a fonte aparece e se o layout não quebra, porque as larguras mudam
  - Camada: `apps/app`

- [x] **F2.2** O app respeita as barras do Android e aproveita telas grandes. *(Achado do autor ao conferir as telas em 2026-12-25; o resto das telas e os Ajustes estão ok.)*
  - [x] Android: conteúdo fora da barra de status, da barra de navegação, do recorte da câmera e do teclado, em qualquer versão *(`MainActivity.kt`: espaço reservado no lado nativo; o APK compila)*
  - [x] desktop: com espaço, conteúdo no centro, até 120rem; Hoje, Esta semana e Algum dia em colunas; Caixa de entrada em grade; detalhe mais largo; janela pequena não muda *(`estilo.css`; visto em capturas de 1280, 1920 e 2560 px)*
  - [x] conferir no aparelho (Samsung): barras e teclado certos *(conferido pelo autor em 2026-12-25)*
  - [x] conferir no monitor QHD em tela cheia *(conferido pelo autor em 2026-12-25)*
  - Limitação: com o modo fixado nos Ajustes diferente do modo do sistema, a faixa das barras segue o sistema (legível, mas de outra cor).
  - Camada: `apps/app`, `apps/app/src-tauri/gen/android`

- [~] **T2.1** Como usuário, quero criar, editar, concluir e apagar tarefas, para registrar o que preciso fazer.
  - Concluir tem desfazer. Apagar é lógico.
  - [x] `packages/dominio`: tipo `Tarefa` e validações (título não vazio, área obrigatória, `ordem` por índice fracionário)
  - [x] operações: criar (na área padrão), editar campo, concluir, desfazer conclusão, apagar (`apagadoEm`) *(`apps/app/src/dados/tarefas.ts`; ligadas na tela provisória, falta conferir no aparelho)*
  - [x] interface: lista, criar com uma linha de texto, detalhe/edição, concluir com aviso "Desfazer" por alguns segundos *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - Camada: `packages/dominio`, `apps/app`
- [~] **T2.2** Como usuário, quero uma **Caixa de entrada**, para jogar coisas lá sem decidir nada.
  - [x] regra no domínio: Caixa de entrada = tarefa sem `quando`, sem prazo e sem recorrência (nenhum campo novo) *(`naCaixaDeEntrada`, `packages/dominio/src/lista.ts`)*
  - [x] tela da Caixa de entrada com criação rápida (só título, sem parser; o parser chega na C5.4) *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - [x] tirar da Caixa com um toque: Hoje / Esta semana / Algum dia *(três botões em cada cartão)*
  - ~~Dúvida: uma tarefa com prazo mas sem `quando` sai da Caixa?~~ Sim, como proposto: prazo já é uma decisão. Na tela Tarefas ela aparece no grupo **Sem quando** (com prazo ou repetição, sem "quando"), que só aparece se tiver alguma (2026-12-17).
- [~] **T2.3** Como usuário, quero dizer **quando** pretendo fazer (Hoje / Esta semana / Algum dia) sem precisar de data.
  - [x] campo `quando` com troca rápida no item e no detalhe *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - [x] listas Hoje, Esta semana e Algum dia, reordenáveis (índice fracionário) *(`chaveParaMover`; reordenar é pelo botão "Ordenar" de cada seção, com subir/descer, que funciona igual no toque e no mouse. Arrastar fica como melhoria. Algum dia começa recolhido, como no Penpot)*
  - ~~Dúvida: o que acontece com uma tarefa "Hoje" não feita quando o dia vira?~~ Continua em Hoje, sem marca de atraso (invariante 6), como proposto: o grupo vem só do campo `quando` (teste em `lista.test.ts`).
- [~] **T2.4** Como usuário, quero dar **prazo** a uma tarefa, para saber o limite.
  - [x] campo `prazo` (data, sem hora) no detalhe; exibição relativa ("sexta", "amanhã") *(`descreverPrazo`)* *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - [x] prazo vencido usa `cor.atraso-suave`, nunca vermelho; teste de componente garante isso *(`Prazo.test.tsx` renderiza com `react-dom/server`, sem dependência nova, e confere a classe e o CSS dela)*
- [~] **T2.5** Como usuário, quero tarefas **recorrentes de data fixa** (conta de luz todo dia 10).
  - [x] formato de `recorrencia` (JSON) com os 3 tipos, validado no domínio *(`validarRecorrencia`; a edição da tarefa já aceita `recorrencia`)*
  - [x] `data_fixa`: subconjunto de RRULE (diária, semanal com dias, mensal dia N ou último dia, anual), com a próxima data em hora local *(`proximaDataFixa`; dia 31 em mês curto cai no último dia)*
  - [x] decidir: subconjunto próprio vs. biblioteca `rrule` (registrar no §13). Recomendação: subconjunto próprio, reaproveitado na A4.2, sem dependência nova *(subconjunto próprio, 2026-12-17)*
  - [x] o formato JSON já reserva **término** (número de vezes ou data) e **vários horários no dia** (lista ou intervalo em horas), sem implementar: chegam na A4.8 (arquitetura §3.3) *(o término já vale para as datas; os horários só são validados)*
  - [x] interface: editor Repetir no detalhe (dia 5, junto da T2.6–T2.9) *(`componentes/EditorRepeticao.tsx`: 3 tipos + "Não repete", prévia em palavras (`descreverRecorrencia`), validação do domínio; término e horários existentes são mantidos até a A4.8. Código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - Camada: `packages/dominio/src/recorrencia`
  - Riscos: fuso, horário de verão e dia 31 em mês curto; testes com datas fixas.
- [~] **T2.6** Como usuário, quero tarefas **recorrentes após conclusão** (trocar escova 3 meses depois).
  - [x] próxima ocorrência = data da conclusão + intervalo (dias, semanas, meses); desfazer a conclusão desfaz a próxima *(cada conclusão é uma `Ocorrencia` com UUIDv7; a próxima sai da leitura, `ultimaVez` + `proximaAposConclusao`; desfazer apaga logicamente a ocorrência)*
  - [x] concluir informando a data ("fiz ontem", "fui em março"); a próxima conta a partir dela. É o que permite aos hábitos começarem com "última vez" (H5.5) *(`concluirTarefa(id, feitaEm)`; data no futuro é recusada)*
  - [x] interface: escolher a data ao concluir e mostrar a próxima (dia 5, junto da T2.5 e T2.7–T2.9) *("Fiz em outro dia" no detalhe, começando em ontem; "Última vez · próxima" no campo Repete (`situacaoDaRecorrencia`); o aviso de conclusão diz a próxima. Código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
- [~] **T2.7** Como usuário, quero tarefas **recorrentes por frequência** (louça 5x/semana), com o progresso visível.
  - [x] meta por período (semana ou mês); cada conclusão registra uma no período atual *(cada conclusão é uma ocorrência do dia em que foi feita; `periodoDe` + `progressoFrequencia` contam na leitura, então virar o período zera sem acumular; data passada conta no período daquele dia; passar da meta conta, 6/5)*
  - [x] progresso "3/5" na lista (o Hoje chega na H5.1) *(no item da lista e no detalhe; cheio quando bate a meta; o aviso de conclusão mostra o novo 4/5. Código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - ~~Dúvida: a semana começa na segunda?~~ Segunda, fixo no MVP (ISO 8601), como proposto.
  - ~~Dúvida: com "toda conclusão gera uma ocorrência" (T2.13), o 3/5 são três ocorrências no mesmo período. Como isso convive com o ID determinístico por `tarefaId + referencia` da T2.8?~~ Decidido na T2.6 (§13, 2026-12-17): cada conclusão da frequência é uma ocorrência com UUIDv7 e `referencia` = dia em que foi feita; o 3/5 conta as concluídas do período na leitura.
- [~] **T2.8** Como procrastinador, quero que **recorrências perdidas não acumulem**, para não me sentir soterrado.
  - Teste: ficar 3 dias sem abrir o app mostra uma louça, e não três.
  - [x] `garantirOcorrenciaAtual(tarefa, agora)` idempotente: arquiva em silêncio (`arquivadaEm`) as ocorrências passadas não feitas e cria só a atual *(só a `data_fixa` tem ocorrência pendente; a atual vale até a próxima data chegar, decisão de 2026-12-17; concluir a data fixa conclui a atual ou adianta a próxima)*
  - [ ] rodar ao abrir o app e ao virar o dia com o app aberto *(ligado em `dados/useDados.ts` com `garantirOcorrencias` e `acompanharViradaDoDia`, que também confere ao voltar ao primeiro plano; falta conferir no desktop e no aparelho)*
  - [x] **ID determinístico** da ocorrência a partir de `tarefaId + referencia` (ex.: UUIDv5-like), para dois aparelhos não criarem a mesma ocorrência duas vezes depois da sync *(UUIDv5 de verdade, SHA-1 próprio conferido com vetores de referência)*
  - [x] testes: 3 dias sem abrir, virar a semana com 2/5, rodar duas vezes seguidas
  - Riscos: o ID determinístico foge da regra "UUIDv7 em tudo" (invariante 2); precisa de registro no §13 antes de implementar. *(Registrado no §13 em 2026-12-17; exceção anotada no §3.2 e no CLAUDE.md.)*
- [~] **T2.9** Como procrastinador, quero **adiar** uma tarefa e, a partir do 3º adiamento, receber uma sugestão gentil (quebrar, mover para Algum dia ou apagar).
  - [x] ação "Adiar": Hoje → amanhã (continua Hoje no dia seguinte), Esta semana → próxima semana; incrementa `adiamentos` *(`adiamento.ts`; data em `adiada_ate` (migração 0003); a adiada some dos grupos até a data e o resumo diz "Mais N adiadas"; trocar o "quando" à mão cancela o adiamento. Botão no detalhe. Código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - [x] no 3º adiamento, cartão gentil com: quebrar, mover para Algum dia, apagar, ou "só adiar" *(`componentes/SugestaoAdiamento.tsx`, também "Deixar como está")*
  - [x] "quebrar" no MVP: cria tarefas novas na mesma área a partir de linhas digitadas e apaga (logicamente) a original *(as partes herdam o "quando"; a original só é apagada depois de criar todas)*
  - ~~Dúvida: "adiar para amanhã" precisa de um campo de data (ex.: `adiadaAte`)? O modelo atual não tem. Proposta: usar `horarioAgendado` só com a data, sem criar campo.~~ Campo novo `adiada_ate` (migração 0003), separado do `horario_agendado`; a adiada some até a data (decisão do autor, 2026-12-17, §13).
- [~] **T2.10** Como usuário, quero etiquetar tarefas com **tags** livres, que cruzam áreas.
  - *("Projetos simples" saiu em 2026-12-13: o agrupador maior agora é a Área, T2.12.)*
  - [x] campo `tags[]`, edição no detalhe, filtro por tag na lista *(`packages/dominio/src/tags.ts`, `componentes/FiltroTag.tsx`. A coluna já existia na 0001, sem migração nova. "Médico" e "medico" são a mesma tag, e vale a grafia já usada; até 30 letras. O filtro é uma tag por vez, só na tela Tarefas, soma com o de área e não é lembrado. Etiquetar não tira da Caixa de entrada; as partes de uma tarefa quebrada herdam as tags. Código pronto em 2026-12-25)*
  - [ ] conferir no desktop e no aparelho: pôr tag com Enter e saindo do campo; tirar com "×", também com texto no campo; a tag aparece no item; filtrar, com o filtro de área em Tudo e numa área; tirar a tag da última tarefa filtrada volta a mostrar todas; quebrar uma tarefa com tag
  - Sem tela no Penpot: reaproveita os chips de apelidos e do filtro de área.
  - Riscos: `#trabalho` já é menção de área no parser (§3.5); tag com `#` exige regra de desempate na C5.1. Tag aceita espaço ("casa nova"), que `#` no meio de um texto não delimita: decidir na C5.1 também.
  - Limitação: `tags` é um campo só na sync (LWW). Pôr tags diferentes na mesma tarefa, offline em dois aparelhos, mantém a lista mais recente; a outra vai para o histórico (Y3.5).
- [~] **T2.11** Como usuário, quero **escolher o modo** (sistema, claro, escuro), para ler com conforto. *(Reduzida em 2026-12-25: a escolha de tema saiu do MVP, arquitetura §12.1.)*
  - A troca é imediata, sem reiniciar. O modo "sistema" acompanha o claro/escuro do aparelho em tempo real.
  - A escolha fica nas preferências do aparelho, fora da sync (arquitetura §12.1). No primeiro uso, o modo segue o sistema.
  - Nenhum componente com cor fixa: um teste ou lint falha se aparecer cor crua fora de `design/tokens`.
  - [x] preferência local de modo (`localStorage` do WebView, sem dependência nova), aplicada antes do primeiro desenho para não piscar *(`public/tema-inicial.js`, script síncrono no `<head>`: o CSP não aceita script embutido)*
  - [x] tela de Ajustes com o modo (sistema, claro, escuro); troca só muda `data-modo` *(código pronto em 2026-12-17, sem a escolha de tema desde 2026-12-25; falta conferir no desktop e no aparelho)*
  - [x] script no `pnpm verificar` que falha com `#hex`, `rgb(`/`hsl(` ou cor nomeada fora de `design/tokens` *(`scripts/verificar-cores.mjs`, também na CI)*
  - [ ] no Penpot: tirar `cor.previa.*`, as paletas `papel` e `mare` e a escolha de tema da tela Ajustes *(já saíram de `design/tokens`; sem isso, a próxima exportação os traz de volta)*
  - Camada: `apps/app`, `design/tokens`
- [~] **T2.12** Como usuário que usa o app para a vida pessoal e para o trabalho, quero separar tudo em **áreas** e **filtrar qualquer tela por área** (Tudo, só Pessoal, só Trabalho), para ver o meu dia de uma frente só ou de ambas.
  - O app já nasce com Pessoal e Trabalho; criar, renomear, escolher cor (da lista `cor.area.*`), definir apelidos e arquivar. Área não se apaga.
  - Toda tarefa tem exatamente uma área; não existe tarefa sem área. Trocar de área é editar um campo. Área não é tag.
  - Configuração **área padrão para itens novos**, de fábrica **Pessoal**, igual em todos os aparelhos (sincronizada). A área padrão não pode ser arquivada sem escolher outra.
  - Filtro no topo de todas as telas que existirem; global (vale para todas) e lembrado entre aberturas, por aparelho, fora da sync.
  - Tarefa nova nasce na área padrão (não na do filtro) e pode ser trocada antes de salvar. Se o filtro esconder a área em que foi salva, aparece o aviso "Salvo em <área>" com atalho para ver.
  - Filtro ativo fica evidente (nome e cor da área); nunca parece que algo sumiu.
  - Teste: filtro em Trabalho não impede lembrete de tarefa Pessoal (vale de verdade a partir da A4.4).
  - Arquivar uma área esconde seus itens de todos os filtros sem apagar nada; desarquivar traz de volta.
  - Teste: dois aparelhos novos que sincronizam ficam com uma Pessoal e uma Trabalho, não duas de cada.
  - [x] `packages/dominio`: regras de área (padrão não arquiva, sempre uma ativa, cor só de `cor.area.*`, apelidos únicos entre áreas ativas) *(nome e apelidos juntos: nenhum termo repete o de outra área ativa, comparando sem `#`, acento e caixa, porque o parser reconhece os dois)*
  - [x] operações: criar, renomear, trocar cor, apelidos, arquivar, desarquivar; trocar a área padrão em `configuracao` *(`apps/app/src/dados/areas.ts`; sem tela ainda)*
  - [x] item com área desconhecida aparece na área padrão, sem mudar o dado gravado (teste de domínio)
  - [x] estado do filtro (Tudo ou uma área) como preferência local, global entre telas *(`preferencia_local`, chave `filtro_area`; filtro numa área arquivada vale Tudo)*
  - [x] componente filtro no topo, marcador de área (nome ou ícone, não só cor) nos itens, seletor de área no detalhe e na criação *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - [x] aviso "Salvo em <área>" com atalho, quando o filtro esconde o item recém-salvo *("Ver" abre o detalhe)*
  - [x] tela de áreas em Ajustes *(criar, renomear, cor, apelidos, arquivar, desarquivar e área padrão)* *(código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - Camada: `packages/dominio`, `apps/app`
  - Notas: o teste de dois aparelhos depende da sync (Y3.4); nesta sprint, só o teste da semente com IDs fixos (já existe desde a F1.3). O teste do lembrete vale a partir da A4.4.

- [~] **T2.13** Como usuário, quero **deixar uma nota ao concluir** uma tarefa ("dentista disse para voltar em 4 meses"), para lembrar depois como foi aquela vez. *(Avaliação de 2026-12-17; arquitetura §3.8.)*
  - Concluir continua sendo um toque; a nota é opcional.
  - A nota é daquela conclusão, não do item: o campo `notas` da tarefa continua sendo a descrição.
  - Desfazer a conclusão não apaga a nota; concluir de novo a mostra outra vez.
  - [x] migração nova (nunca mexer na 0001): coluna `nota` em `ocorrencia` *(`0004_nota_ocorrencia.sql`)*
  - [x] toda conclusão gera uma `Ocorrencia`, inclusive a de tarefa avulsa (`referencia = 'unica'`, ID determinístico a partir da tarefa, junto do registro da T2.8 no §13); ajustar o "concluir" e o "desfazer" da T2.1 *(`conclusaoAvulsa`/`desfazerConclusaoAvulsa`; tarefa e ocorrência numa transação só com `gravarJuntas`, §13)*
  - [x] operação "escrever nota da conclusão" pela camada de operações *(`notaDaConclusao` no domínio, até 500 letras; `escreverNotaDaConclusao` no app)*
  - [x] interface: o aviso "Desfazer" ganha "+ nota", que abre um campo curto; a nota aparece no detalhe da tarefa concluída *(o aviso não some enquanto o campo está aberto; "Nota guardada · Ver" abre o detalhe, que mostra e edita a nota e tem "Reabrir"; nas recorrentes, "Nota da última vez". Código pronto em 2026-12-17; falta conferir no desktop e no aparelho)*
  - Camada: `packages/dominio`, `apps/app`
  - Riscos: depende do ID determinístico da ocorrência (T2.8); se a T2.8 atrasar, a T2.13 vai junto.
  - Limitação aceita (§13, 2026-12-18): nas recorrentes `apos_conclusao` e `frequencia`, desfazer apaga a conclusão e concluir de novo é outra conclusão, sem a nota anterior. O critério "concluir de novo a mostra outra vez" vale por inteiro para a avulsa e a `data_fixa`.
  - *(Revisão de 2026-12-18: corrigido em `876066e` que dar repetição a uma avulsa concluída a tirava das listas.)*
  - **Pendências da revisão (2026-12-18), para a próxima iteração:**
  - [x] depois de guardar a nota, o aviso "Nota guardada · Ver" substitui o que tinha "Desfazer"; na recorrente não sobra como desfazer. Manter o "Desfazer" no aviso da nota (ou juntar os dois) *(`apps/app/src/App.tsx`)* *(2026-12-25: "Nota guardada · Ver · Desfazer". O aviso também era fechado logo depois de abrir e, pelo código, não chegava a aparecer; corrigido. Cancelar a nota volta para o aviso com "Desfazer". Falta conferir na tela)*
  - [ ] o campo da nota fica dentro da região `aria-live` do aviso; conferir no TalkBack se ele lê cada letra digitada e, se ler, tirar o formulário da região anunciada *(`componentes/Aviso.tsx`)*
  - [x] `listarOcorrenciasDeRecorrentes("todos")` passou a ler as ocorrências de todas as tarefas, inclusive avulsas concluídas há muito tempo: cresce sem limite e o nome engana. Renomear e limitar (ex.: só as `unica` de tarefas ainda concluídas e as das recorrentes) *(`dados/leitura.ts`)* *(2026-12-25: virou `listarOcorrenciasDasTelas`, com as recorrentes, as avulsas não concluídas e as concluídas nos últimos 7 dias. As avulsas reabertas ficam porque guardam a nota)*
  - [x] `gravarJuntas` (tarefa e ocorrência numa transação) sem teste próprio: cobrir a divisão do lote por escrita e a conferência de "não encontrado", com o SQLite do Node, como em `packages/sync` *(`dados/escrita.ts`)* *(2026-12-25: `dados/dados.test.ts`, com o esquema das migrações. Limite documentado: "não encontrado" só aparece depois do commit, então as outras escritas do lote já entraram)*
  - [x] rodar o `/code-review` sobre a T2.13 (mexe na camada de escrita usada pela sync) *(2026-12-25: 5 correções, com testes: o detalhe mostra a nota da conclusão certa (`conclusaoNoDetalhe`), inclusive na avulsa que já foi recorrente e no "Fiz em outro dia"; toque duplo em concluir não dá erro (`uma-por-vez.ts`); outro aviso grava a nota em digitação em vez de perdê-la (`avisos.ts`); a nota no aviso mantém as quebras de linha)*
  - [ ] conferir no desktop e no aparelho: concluir avulsa → "+ nota" → guardar → "Ver" mostra a nota e "Reabrir"; "Desfazer" no aviso "Nota guardada" e depois de cancelar a nota; reabrir e concluir de novo mostra "Ver nota"; recorrente mostra "Nota da última vez"; avulsa concluída não deixa mudar a repetição; toque duplo em concluir; concluir outra tarefa com a nota aberta grava a nota; "Fiz em outro dia" → nota → "Ver" mostra "Nota de <dia>"; Enter guarda e Shift+Enter quebra a linha, também com o teclado do Android

---

## Sprint 3 — Sync + criptografia

**Objetivo:** a mesma tarefa aparece no celular e no PC, criptografada na nuvem.

**Iniciada em 2026-12-25**, com a sprint 2 ainda aberta: nela só faltam conferências no desktop e no aparelho, o segredo do F2.0, a S2.1 (2027-01-02) e o design (D2.1, D2.4).

**Ordem de ataque (por risco):** Y3.1 (merge) → Y3.6 (cripto e formato do arquivo, antes de gravar o primeiro log no destino) → Y3.2 e Y3.8 (pasta local, rodada de sync completa) → Y3.4 e Y3.5 → Y3.3 (Drive) → Y3.7 e Y3.9 (interface, depende da D2.4).

- [x] **Y3.1** Toda alteração gera uma operação com HLC no log local (testes de propriedade do merge).
  - [x] escrita local grava a operação junto da linha *(feito na O2.0)*
  - [x] merge: `montarLoteMerge` guarda as operações recebidas no log e atualiza as linhas pelo maior HLC de cada campo *(`packages/sync/src/merge.ts`, 2026-12-25)*
  - [x] ponto de entrada no app, na mesma fila das escritas locais *(`aplicarOperacoes`, `dados/escrita.ts`; ninguém chama ainda, a rodada de sync chega na Y3.2)*
  - [x] testes de propriedade: 60 simulações com semente fixa, 3 aparelhos de relógios desajustados e entrega fora de ordem e repetida; todos chegam ao mesmo banco *(`merge.test.ts`, com o SQLite do Node)*
  - Camada: `packages/sync`, `apps/app/src/dados`
- [ ] **Y3.2** Interface `ProvedorArmazenamento` + provedor **Pasta local**.
  - [ ] interface e provedor em memória para os testes
  - [ ] rodada de sync em TS puro: enviar as próprias operações num arquivo `<seq>.bin`, ler `<seq+1>.bin` dos outros e aplicar; interromper no meio e repetir não perde nem duplica
  - [ ] migração nova: último `seq` lido de cada aparelho e até onde as próprias já foram enviadas (local, fora da sync)
  - [ ] provedor Pasta local no desktop (comandos Rust, só dentro da pasta escolhida) e no Android (plugin SAF do spike S1.5)
  - [ ] depois de o app ganhar uma migração, reaplicar o próprio log para os campos que ele ainda não conhecia *(o merge já aceita; falta quem chame)*
  - Camada: `packages/sync`, `apps/app/src-tauri`, `plugins/`
  - Riscos: um arquivo lido pela metade (a pasta pode ser sincronizada por outra ferramenta) não pode avançar o `seq`.
- [ ] **Y3.3** Provedor **Google Drive** (`drive.file`).
  - [ ] autorização perdida (revogada, expirada, 6 meses sem uso) não trava o app: ele continua local, mostra um aviso discreto com "Entrar de novo" e envia depois o que ficou pendente
  - [ ] credenciais do Google num ponto só de configuração, para trocar de projeto se o app for distribuído (arquitetura §9)
- [ ] **Y3.4** Como usuário, quero que alterações em campos diferentes do mesmo item, feitas offline em dois aparelhos, **não se percam**.
  - [x] uma operação que chega **antes da criação do item** não se perde: o aparelho C lê o log de B (que renomeou a tarefa) antes do log de A (que a criou), e o título final é o de B. Caminhos: aplicar as operações de todos os logs ordenadas por HLC em cada rodada, ou guardar as de itens ainda desconhecidos numa tabela de pendentes até o item chegar. O merge por `UPDATE` condicional sozinho perde essa alteração em silêncio, porque `titulo`, `area_id` e `ordem` são `NOT NULL` e não há linha provisória *(revisão da F1.3)* *(feito na Y3.1: o próprio log guarda as que esperam, sem tabela de pendentes, §13)*
  - [x] teste de propriedade: as mesmas operações aplicadas em qualquer ordem dão o mesmo banco *(feito na Y3.1)*
  - [ ] valor que esta versão do app não aceita (ex.: um `quando` novo, recusado pelo `CHECK`) não trava a sync: hoje desfaz o lote inteiro
  - [ ] conferir entre o desktop e o aparelho, offline nos dois, depois da Y3.2
- [ ] **Y3.5** Como usuário, quando eu editar o mesmo campo em dois aparelhos offline, quero que a mais recente prevaleça e que a **outra fique no histórico**, com um aviso.
  - [ ] um aparelho com o **relógio muito adiantado** (ex.: data em 2030) não vence para sempre nem arrasta o relógio dos outros: `receber` do HLC tem um limite de desvio, e a operação além do limite gera aviso em vez de ser aplicada em silêncio *(revisão da F1.3; hoje `receber` aceita qualquer HLC)*
  - [ ] as perdedoras já ficam no log local (Y3.1); falta distinguir conflito de edição comum, mostrar o histórico e avisar
- [ ] **Y3.6** Como usuário, quero que meus dados na nuvem fiquem **criptografados** com minha senha.
  - [ ] `packages/cripto`: chave mestra aleatória, embrulhada por chave derivada da senha (Argon2id); blobs com XChaCha20-Poly1305 (§6)
  - [ ] formato versionado do arquivo de log, com o caminho autenticado, para um arquivo trocado de lugar ser recusado
  - [ ] chave mestra no keystore do sistema, no Windows, no Linux e no Android (invariante 4)
  - [ ] testes com vetores conhecidos: senha errada, arquivo alterado e arquivo truncado
  - Riscos: a biblioteca (libsodium em WASM ou no Rust) precisa de avaliação e registro no §13; medir o Argon2id no aparelho.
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
- [ ] **A4.8** Como usuário em tratamento, quero criar um **lembrete de remédio** em poucos toques ("amoxicilina, de 8 em 8 horas, por 7 dias"), para ser avisado de cada dose sem montar uma tarefa na mão. *(Avaliação de 2026-12-17; arquitetura §3.7.)*
  - É uma tarefa com `tipo = lembrete`: aparece na seção **Lembretes** e no Hoje (doses do dia), nunca nas listas de Tarefas nem na Caixa de entrada.
  - Assistente: o quê, de quantas em quantas horas **ou** em quais horários, por quantos dias (ou até quando), primeiro horário.
  - Cada dose dispara no horário exato, com a mesma garantia da A4.4 (celular parado ou reiniciado, todas as áreas).
  - Tocar na notificação abre o app direto na dose, com "Tomei".
  - Dose não marcada é arquivada em silêncio ao passar a próxima (invariante 6); o app não insiste.
  - O histórico mostra "19 de 21 doses", sem destacar as que faltaram.
  - Ao fim do período, o lembrete sai da seção sozinho e fica no histórico.
  - [ ] migração nova: coluna `tipo` em `tarefa` (`tarefa` por padrão, ou `lembrete`)
  - [ ] recorrência `data_fixa` com término (vezes ou data) e vários horários no dia; ocorrência com `referencia` de data e hora (formato reservado na T2.5)
  - [ ] alarmes: agendar só a janela das próximas 48 h e completar ao abrir, no boot e a cada disparo, sempre idempotente (invariante 8)
  - [ ] listas de Tarefas e Caixa de entrada filtram `tipo = lembrete`
  - [ ] seção Lembretes (ativos e encerrados) e assistente de criação
  - Camada: `packages/dominio`, `plugins/android-alarmes`, `apps/app`
  - Riscos: horário de verão e fuso com intervalos em horas ("de 8 em 8" atravessando a meia-noite); testes com datas fixas. "Tomei" direto na notificação, sem abrir o app, fica no pós-MVP (arquitetura §7.1).

---

## Sprint 5 — Captura por voz + Hoje

**Objetivo:** apertar o microfone, falar e o item certo ser criado. Abrir o app e ver o dia.

- [ ] **C5.1** Parser pt-BR (`texto → RascunhoDeItem`) com 100+ casos de teste: datas relativas, horários, recorrências, frequência, lembrete, evento vs tarefa, **menção explícita de área**.
  - "#trabalho mandar relatório sexta" → área Trabalho, título sem a menção. Reconhece nome e apelidos da área. Sem menção, área padrão. Inferir área pelo conteúdo fica fora do MVP.
  - **Lembrete de tratamento** (A4.8): "amoxicilina de 8 em 8 horas por 7 dias" → `tipo = lembrete`, 3 horários por dia, termina em 7 dias; "tomar vitamina às 8h e às 20h por 30 dias" → dois horários fixos. Na dúvida (sem duração, intervalo estranho), o cartão de confirmação abre com o assistente preenchido; nada se perde (invariante 7).
- [ ] **C5.2** Como usuário, quero **tocar no microfone, falar e ver um cartão de confirmação** editável antes de salvar.
  - O cartão sempre mostra a área (a mencionada no texto ou a padrão) e deixa trocar com um toque antes de salvar.
- [ ] **C5.3** Como usuário, quando o app não entender, quero que o texto **vá para a Caixa de entrada**, sem erro e sem perder nada.
  - Vai na área mencionada, se houver, senão na área padrão.
- [ ] **C5.4** A mesma linguagem natural na caixa de texto de captura (digitada).
- [ ] **C5.5** Atalho global de captura no desktop.
- [ ] **C5.6** "Compartilhar com Prancheta" no Android.
- [ ] **H5.1** Como usuário, quero a tela **Hoje**, com eventos do dia (locais + Google), tarefas de hoje, recorrências do dia, doses do dia (A4.8) e progresso dos hábitos.
  - Respeita o filtro de área: ver o dia só pessoal, só trabalho ou tudo.
- [ ] **H5.2** Limite sugerido de 3 prioridades.
- [ ] **H5.3** Agendar uma tarefa num horário, arrastando-a para a linha do tempo do dia.
- [ ] **H5.4** Busca global, respeitando o filtro de área (com atalho para buscar em Tudo).
- [ ] **H5.5** Como usuário, quero uma tela de **Hábitos** que mostre há quanto tempo fiz cada coisa e quando deveria fazer de novo ("Ir ao dentista · a cada 6 meses · passou 8 dias do ciclo"), para cuidar do que não tem data marcada. *(Avaliação de 2026-12-17; arquitetura §3.6.)*
  - Hábito não é entidade: a tela lista as tarefas `apos_conclusao` (ciclo, última vez, quanto falta ou passou) e `frequencia` (progresso no período e total do ano). A `data_fixa` fica fora.
  - "Passou do ciclo" usa `cor.atraso-suave` e texto neutro; nunca vermelho nem "atrasado" (invariante 6).
  - Dá para registrar uma vez passada com a data ("fui em março"), inclusive num hábito recém-criado (usa o critério da T2.6).
  - Respeita o filtro de área.
  - [ ] consulta de leitura: última conclusão, próxima e diferença, por tarefa (TS puro, com testes de datas fixas)
  - [ ] tela Hábitos, celular e desktop; acesso a partir do Hoje
  - Camada: `packages/dominio`, `apps/app`
  - Dúvida: precisa de um campo para esconder um hábito da tela (`acompanhar`)? Proposta: não no MVP; só se o uso real pedir.
- [ ] **H5.6** Como usuário, quero **ligar um compromisso a um hábito** ("Academia seg/qua/sex 7h" → hábito Academia) e, depois dele, responder "Foi?", para contar quantas vezes fui no ano sem marcar nada em dois lugares. *(Avaliação de 2026-12-17; arquitetura §3.6.)*
  - Depois que um evento ligado termina, o Hoje mostra um cartão gentil "Foi à academia?". O "sim" conclui o hábito com a data do evento.
  - Cada instância de um evento recorrente é perguntada uma vez só, em qualquer aparelho que já tenha recebido a resposta.
  - O "não" só esconde o cartão naquele aparelho e não grava nada.
  - O cartão só aparece para eventos que terminaram nas últimas 24 h; nunca vira fila de pendências.
  - Compromisso sem hábito ligado continua sem conclusão.
  - [ ] migração nova: coluna `evento_origem` (JSON `{eventoId, inicio}`) em `ocorrencia`
  - [ ] ligar e desligar evento ↔ hábito pelo `Vinculo`, no detalhe do evento e no do hábito
  - [ ] regra do cartão (eventos ligados, terminados nas últimas 24 h, sem ocorrência com aquele `evento_origem`), em TS puro com testes
  - Camada: `packages/dominio`, `apps/app`
  - Dúvida: eventos externos (iCal) também podem ser ligados? Proposta: sim, a ligação é local e o evento continua somente leitura.
- [ ] **H5.7** Como usuário, quero ver o **histórico de um item** (quando fiz, quanto tempo entre uma vez e outra, notas), para acompanhar meus hábitos e tratamentos ao longo do tempo. *(Avaliação de 2026-12-17; arquitetura §3.8.)*
  - Lista das conclusões com data, intervalo desde a anterior, nota (T2.13) e, quando houver, o compromisso de origem (H5.6).
  - Nos lembretes de tratamento, mostra "19 de 21 doses"; em nenhum caso destaca o que faltou.
  - A nota de uma conclusão pode ser escrita ou editada daqui.
  - Abre a partir do detalhe da tarefa, da tela Hábitos e da seção Lembretes.
  - Camada: `packages/dominio`, `apps/app`

- [ ] **H5.8** Como pessoa desorganizada, quero montar minha **rotina** (manhã, tarde, noite) e vê-la todo dia no Hoje, para fazer o básico sem ter que decidir nada. *(Avaliação de 2026-12-25; arquitetura §3.9.)*
  - Rotina não é entidade: é uma tarefa `data_fixa` diária ou semanal com dias, com o campo `rotina` (`manha`, `tarde`, `noite`, `qualquer_hora`).
  - O Hoje mostra o bloco da parte do dia atual; com tudo feito, ele recolhe ("Manhã feita"). Concluir é um toque, com desfazer.
  - Não aparece nas listas de Tarefas, na Caixa de entrada nem na tela Hábitos; não tem "Adiar"; não conta nas 3 prioridades (H5.2).
  - Não feita, sai na virada do dia, sem marca, sem contagem do que faltou e sem vermelho (invariante 6). Teste: rotina de seg a sex não feita na sexta não aparece no sábado.
  - Aviso opcional por parte do dia, um só para o bloco, com a garantia da A4.4 e em todas as áreas.
  - Ao passar de 3 itens numa parte do dia, o app sugere começar pequeno, sem impedir.
  - Respeita o filtro de área.
  - [ ] migração nova: coluna `rotina` em `tarefa`
  - [ ] domínio: validar `rotina` só com a recorrência aceita; itens da rotina de hoje por parte do dia, em TS puro com testes de datas fixas
  - [ ] listas de Tarefas filtram as rotinas; concluir a de hoje não adianta a próxima
  - [ ] interface: bloco no Hoje, criar e editar a rotina, celular e desktop, no claro e no escuro
  - [ ] aviso por bloco, recalculado a partir do banco (invariante 8)
  - Camada: `packages/dominio`, `apps/app`, `plugins/android-alarmes`
  - Riscos: depende da H5.1 (Hoje) e, para o aviso, da A4.4. Aumenta uma sprint já cheia; rever a capacidade no início da sprint 5.
  - Dúvida: o que acontece com o item da manhã não feito quando chega a tarde? Proposta: continua acessível no bloco, recolhido e sem marca, até o fim do dia.
  - Dúvida: a que horas começa cada parte do dia, e onde fica guardado o horário do aviso (por aparelho ou sincronizado)? Decidir no início da sprint 5.

**Capacidade (2026-12-17):** H5.5, H5.6 e H5.7 somam ~5 dias a uma sprint que já tinha o parser (C5.1) e o Hoje. Revisar no início da sprint 5.

---

## Sprint 6 — Caderno

**Objetivo:** guardar estudo, listas e ideias.

- [ ] **N6.1** Páginas em hierarquia (pai/filho), com reordenação.
  - Página nova nasce na área padrão; subpáginas seguem a raiz. O Caderno respeita o filtro de área.
- [ ] **N6.2** Editor rico: títulos, listas, checklists, negrito e itálico, links, citações, código.
- [ ] **N6.3** Merge por bloco no sync.
- [ ] **N6.4** Vínculos: mencionar tarefas, eventos e páginas dentro de uma página (`@`), com navegação.
- [ ] **N6.5** Busca no conteúdo das páginas.
- [ ] **N6.6** Anexar imagem a uma página. É a **infraestrutura de anexos** do app (arquitetura §5.6).
  - O arquivo fica **no aparelho**, na pasta de dados do app, nomeado pelo hash; funciona sem nenhuma nuvem configurada (`provedorId = local`).
  - Com sync, sobe criptografado para `<espaco>/anexos/<aparelhoId>/<hash>.bin`; nenhum aparelho escreve na pasta de outro (invariante 3).
  - Nos outros aparelhos, o arquivo é baixado ao abrir; antes disso aparece um marcador com nome e tamanho, nunca um erro.
  - Apagar é lógico na linha; o arquivo é removido depois, pelo aparelho dono.
- [ ] **N6.7** Como usuário, quero **anexar um arquivo pequeno a uma conclusão** (foto da receita, comprovante), para guardar junto da nota daquela vez. *(Avaliação de 2026-12-17; arquitetura §3.8.)*
  - Usa a infraestrutura da N6.6, com dono `ocorrencia`; aparece no histórico (H5.7).
  - Limite por arquivo (proposta: 10 MB); imagem grande é reduzida ao anexar.

---

## Sprint 7 — Sync LAN + robustez

**Objetivo:** sincronizar com o PC sem nuvem e confiar nos próprios dados.

- [ ] **L7.0** Servidor LAN: o desktop expõe HTTP na LAN e o celular faz GET/POST. *(Veio da S1.7.)*
  - [ ] servidor HTTP mínimo em Rust no desktop (escolher lib leve; questionar dependência)
  - [ ] confirmar firewall do Windows e permissão de rede local no Android (cleartext na LAN)
- [ ] **L7.1** Pareamento por QR code (desktop mostra, celular escaneia).
- [ ] **L7.2** Como usuário, com os dois aparelhos ligados na mesma rede, quero tocar em "Sincronizar com PC" e trocar os dados.
  - Os arquivos de anexo (N6.6) vão pelo mesmo canal.
- [ ] **R7.1** Compactação de logs e snapshots.
- [ ] **R7.2** Exportar Markdown, JSON e ICS (tudo ou uma área), com os anexos como arquivos. Importar JSON.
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
  - [ ] antes de trocar a chave de assinatura do APK: sync ou exportar/importar (R7.2) testado com os dados reais, porque a troca exige desinstalar e apaga os dados do celular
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
10. **Temas da comunidade** (arquitetura §12.1), nesta ordem. Mudam a aparência inteira, não só cores; plugins que executam código e CSS livre estão descartados
    - camada de tokens por tipo de peça (fundo, cartão, botão, campo, barra, folha) e um tema **Windows 3.0** feito por código, como prova do formato
    - importar um tema como pacote (JSON, fontes, imagens), validado, guardado no aparelho e aplicado sem piscar; o seletor de tema volta aos Ajustes
    - editor visual sobre o mesmo formato
11. Filtro com várias áreas ao mesmo tempo (ex.: Pessoal + Estudo)
12. Silenciar uma área por horário (ex.: Trabalho fora do expediente), explícito e separado do filtro
13. Inferir a área pelo conteúdo da descrição, sem menção explícita (ex.: "reunião com o cliente" → Trabalho)
14. **Painel ao longo do tempo:** mapa de calor e totais por hábito, intervalos entre conclusões, gráficos em SVG próprio; mostra o que foi feito, nunca o que faltou (arquitetura §3.8)
15. **Widgets (baixa prioridade):** widget Android **só de leitura** com o resumo do dia e janela compacta pela bandeja no Windows e Linux (arquitetura §7.1). Widget nativo do Windows 11 descartado
16. "Tomei" e "Concluir" direto na notificação e no widget, sem abrir o app. Depende de decidir a fila de ações nativas (arquitetura §7.1)
17. Padrões ao longo do tempo ("você costuma ir à academia terça e quinta"), só depois do uso real (P8.1)
18. Concluir compromisso sem hábito ligado, se o uso real pedir
