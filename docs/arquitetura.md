# Prancheta — Arquitetura e decisões

> Documento vivo. Toda decisão relevante entra aqui, com o motivo. Quando uma decisão mudar, atualize a seção e registre no [Registro de decisões](#13-registro-de-decisões).
>
> Última atualização: 2026-12-13

---

## 1. Visão

Prancheta é um app pessoal de organização para **pessoas que têm dificuldade em se organizar** (procrastinadores, desorganizados, quem nunca teve o hábito). Junta num só lugar:

| Módulo | O que guarda |
|---|---|
| **Tarefas** | Coisas a fazer sem horário marcado: com ou sem prazo, avulsas ou recorrentes |
| **Agenda** | Compromissos com horário marcado |
| **Caderno** | Páginas livres: estudo, listas, ideias, textos |

A porta de entrada do app é a tela **Hoje**, que junta os eventos do dia, as tarefas escolhidas para hoje e as recorrências do dia.

### Princípios (critério de desempate para qualquer decisão)

1. **Pouco atrito:** capturar algo em menos de 2 segundos, por texto ou **voz**.
2. **Pouca culpa:** nada de vermelho agressivo e nada de atraso que acumula. O app sugere, não cobra.
3. **Lembrar sem falhar:** um lembrete que não dispara é o pior bug possível.
4. **Dados do usuário:** local-first, criptografados, na nuvem que o usuário escolher, exportáveis em formato aberto.
5. **Sem backend:** o app não tem servidor próprio, nem agora nem depois.

### Fora de escopo do MVP

Diagramas e mapas mentais, escrita no Google/Outlook Calendar, iOS e macOS, colaboração entre pessoas, distribuição em loja, sync pela internet sem nuvem.

---

## 2. Plataformas e stack

| Item | Decisão |
|---|---|
| Plataformas do MVP | Android, Windows, Linux |
| Framework | **Tauri 2** |
| Frontend | **TypeScript** + React ou Svelte (decidir no spike) |
| Lógica de domínio | TypeScript, o máximo possível; Rust só onde for necessário |
| Código nativo Android | Plugins Tauri em **Kotlin**: alarmes, voz, OAuth Google, acesso a pastas |
| Banco local | **SQLite** (plugin SQL do Tauri), com migrações versionadas |
| Editor do Caderno | TipTap (ProseMirror); validar desempenho no spike |
| Criptografia | libsodium: Argon2id + XChaCha20-Poly1305 |
| Plano B | **Flutter**, se o spike reprovar alarmes, OAuth ou voz no Android |

**Por quê:** o ecossistema web tem os melhores editores e componentes, e é onde agentes de IA rendem mais. Tauri gera apps leves para as 3 plataformas. MAUI foi descartado porque não suporta Linux. Avalonia e Uno foram descartados porque não têm editor rico maduro.

---

## 3. Modelo de domínio

### 3.1 Regra de classificação

> **Se tem um horário marcado que não depende só de você, é Agenda. Todo o resto é Tarefa.**

- "Dentista 14h" é um **Evento**.
- "Pagar conta de luz, vence dia 10" é uma **Tarefa** recorrente de data fixa, com prazo e lembrete.
- "Lavar a louça 5x por semana" é uma **Tarefa** recorrente por frequência, sem dia e sem horário.

### 3.2 Entidades

```
Espaco        id, nome, provedores[]                 -- ex.: Pessoal, Trabalho
Tarefa        id, espacoId, titulo, notas?, quando (hoje|semana|algum_dia|null),
              prazo?, horarioAgendado?, recorrencia?, lembretes[], tags[],
              projetoId?, concluidaEm?, adiamentos, ordem
Ocorrencia    id, tarefaId, referencia (data|periodo), concluidaEm?, arquivadaEm?
Evento        id, espacoId, titulo, inicio, fim, diaInteiro, local?, notas?,
              recorrencia?, lembretes[], origem (local|ical:<fonte>)
Pagina        id, espacoId, paiId?, titulo, ordem
Bloco         id, paginaId, tipo (paragrafo|titulo|checklist|lista|...), conteudo, ordem
Vinculo       id, origem(tipo,id), destino(tipo,id)  -- nota↔tarefa↔evento
Anexo         id, dono(tipo,id), nome, mime, tamanho, hash, provedorId
FonteCalendario id, nome, tipo (ical), urlSecretaRef (no keystore), cor, ultimaLeitura
```

Regras transversais:

- **IDs:** UUIDv7 em tudo, gerados no aparelho.
- **Apagar:** sempre lógico (`apagadoEm`). Isso deixa uma "lápide" que permite propagar o apagamento.
- **Ordem em listas:** índice fracionário (string), para reordenar sem conflito.
- **Campos de sync** em toda linha: `hlc` da última alteração por campo (ver §5).

### 3.3 Recorrência de tarefas: três tipos

| Tipo | Exemplo | Próxima ocorrência |
|---|---|---|
| `data_fixa` | Conta de luz todo dia 10 | Calculada pelo calendário (RRULE), independente de quando foi concluída |
| `apos_conclusao` | Trocar escova 3 meses após a última troca | A partir da data em que foi concluída |
| `frequencia` | Louça 5x/semana | Meta por período; o Hoje mostra o progresso (3/5) |

**Regra anti-culpa:** recorrência perdida **não acumula**. Ao virar o dia ou o período, as ocorrências não feitas são arquivadas em silêncio (`arquivadaEm`). Só aparece a ocorrência atual.

### 3.4 Adiar sem culpa

Cada adiamento incrementa `adiamentos`. A partir do 3º, o app pergunta com gentileza: quebrar em partes, mover para "Algum dia" ou apagar. O app nunca usa vermelho para indicar atraso.

---

## 4. Captura rápida e voz

A captura é a funcionalidade **mais importante** do app.

### 4.1 Pontos de entrada

| Plataforma | Entrada |
|---|---|
| Android | Botão de microfone no app, botão "+" flutuante, widget na tela inicial (pós-MVP), "Compartilhar com Prancheta" |
| Desktop | Atalho global de teclado que abre a caixa de captura |

### 4.2 Fluxo

```
[fala ou digita] → texto → parser de linguagem natural (pt-BR)
→ cartão de confirmação (tipo, título, data, recorrência, lembrete — tudo editável)
→ salvar   (ou: sem confirmação → vai para a Caixa de entrada como texto puro)
```

Exemplos que o parser precisa entender:

- "dentista sexta às 14h" → Evento
- "pagar conta de luz todo dia 10" → Tarefa `data_fixa` mensal
- "lavar louça cinco vezes por semana" → Tarefa `frequencia`
- "comprar pão amanhã" → Tarefa com `quando`=amanhã
- "me lembra de ligar pra mãe às 19h" → Tarefa com lembrete às 19h

### 4.3 Decisões

| Item | Decisão | Por quê |
|---|---|---|
| Voz no Android | **`SpeechRecognizer` nativo** via plugin Kotlin, preferindo reconhecimento **offline** (`EXTRA_PREFER_OFFLINE`, pacote pt-BR) | Mesma experiência do Samsung Reminder, sem servidor próprio, funciona offline |
| Voz no desktop | Pós-MVP: **whisper.cpp local** (via Rust) | Windows e Linux não têm reconhecimento nativo equivalente; whisper roda local e é privado |
| Parser | **Regras próprias em TS** + `chrono-node` (módulo pt) para datas | Determinístico, offline, testável; a mesma função serve para texto e voz |
| IA/LLM no parser | Não no MVP; talvez um modelo local opcional no futuro | Princípio de não enviar dados para servidores |
| Confiança baixa | Se o parser não tiver certeza, salva como texto na Caixa de entrada | Capturar nunca falha; organizar fica para depois |

O parser é um módulo puro (`texto → RascunhoDeItem`) com **bateria grande de testes** em pt-BR.

---

## 5. Sincronização

### 5.1 Modelo: log de operações por aparelho

- Toda alteração gera uma **operação**: `{id, entidade, entidadeId, campo, valor, hlc, aparelhoId}`.
- O SQLite local é a fonte da verdade do aparelho. As operações também são gravadas num **log append-only**.
- Cada aparelho **só escreve os próprios arquivos de log** no destino de sync (`<espaco>/logs/<aparelhoId>/<seq>.bin`). Por isso nunca há conflito de arquivo.
- Para sincronizar, o aparelho lê os logs dos outros aparelhos a partir do último ponto lido e aplica o merge.
- **Compactação:** um snapshot periódico (`<espaco>/snapshots/`) permite podar logs antigos.

**Invariante:** um aparelho **nunca** escreve nem apaga arquivos de outro aparelho (exceto na compactação coordenada).

### 5.2 Merge: last-writer-wins por campo com HLC

- Cada campo de cada entidade fica com o valor da operação de **maior HLC**.
- **HLC (relógio lógico híbrido)** = hora física + contador lógico + aparelhoId (desempate). Respeita causalidade mesmo com relógios desajustados.
- Alterações em **campos diferentes** do mesmo item nunca se perdem.
- Alterações no **mesmo campo**, feitas offline em dois aparelhos, mantêm a mais recente. **A perdedora vai para o histórico** e o app avisa, então nada some em silêncio.
- **Texto do Caderno:** merge **por bloco** (parágrafo). Adotar CRDT (Yjs ou Loro) depois, só no Caderno, se fizer falta.

**Por quê:** é uma pessoa só e edições simultâneas no mesmo campo são raras. LWW é simples, previsível e barato. CRDT completo no MVP custaria caro.

### 5.3 Transportes

Todos os transportes usam o mesmo log e o mesmo merge. Só muda **onde os arquivos ficam**.

```ts
interface ProvedorArmazenamento {
  id: string
  listar(caminho: string): Promise<Entrada[]>
  ler(caminho: string): Promise<Uint8Array>
  escrever(caminho: string, dados: Uint8Array): Promise<void>
  apagar(caminho: string): Promise<void>
}
```

| Transporte | Status | Notas |
|---|---|---|
| **Pasta local** | MVP | Base de testes; também permite usar qualquer ferramenta externa de sync de pastas, a critério do usuário (não é dependência do app) |
| **Google Drive** | MVP | Escopo `drive.file`, pasta visível ao usuário |
| **Sync pela rede local (LAN)** | MVP (sprint 7) | Versão simples, ver §5.4 |
| **OneDrive** | Pós-MVP | Microsoft Graph, pasta do app |
| LAN avançada, descoberta automática, fora de casa | Futuro | — |

### 5.4 Sync pela rede local (versão simples)

Premissas aceitas: **os dois aparelhos ligados, com o app aberto, na mesma rede**.

1. **Pareamento (uma vez):** o desktop mostra um QR code com `ip:porta` + chave pública + código de pareamento. O celular escaneia. As chaves ficam guardadas.
2. **Sincronizar:** botão "Sincronizar com PC" no celular. O desktop expõe um servidor HTTP mínimo na LAN, **só enquanto a tela de sync estiver aberta**.
3. **Troca:** cada lado envia os logs que o outro não tem. Os mesmos arquivos e o mesmo merge da nuvem.
4. **Segurança:** canal autenticado pelas chaves do pareamento. O conteúdo já vai criptografado, porque é o mesmo blob da nuvem.

Sem descoberta automática (mDNS) e sem sync em segundo plano no MVP.

### 5.5 Várias nuvens (arquitetura desde o dia 1)

- O conceito de **Espaço** separa os dados. Cada espaço aponta para **um ou mais provedores**.
  - Exemplo: Pessoal no Google Drive, Trabalho no OneDrive.
  - Exemplo: o mesmo espaço espelhado em dois provedores, como backup.
- **Anexos** podem ir para um provedor diferente do provedor dos dados. Texto ocupa poucos MB; anexos ocupam espaço.
- **No MVP:** a tabela `espaco.provedores` e a interface existem, com um espaço padrão. A interface de usuário para múltiplos espaços fica para depois.

---

## 6. Segurança e privacidade

| Item | Decisão |
|---|---|
| Criptografia na nuvem/LAN | **E2E**: chave mestra aleatória, embrulhada por chave derivada da senha (Argon2id); blobs com XChaCha20-Poly1305 |
| Recuperação | **Chave de recuperação** gerada no onboarding, para imprimir ou guardar. Senha e chave de recuperação perdidas significam dados da nuvem perdidos (os locais continuam) |
| Segredos locais | Tokens OAuth, URLs secretas do iCal e chave mestra no keystore do sistema (Android Keystore, Windows Credential Manager/DPAPI, libsecret) |
| Banco local | Sem criptografia no MVP (o sistema do aparelho já protege); SQLCipher opcional no futuro |
| Bloqueio do app | PIN/biometria opcional (sprint 7) |
| Rede | O app só acessa: provedores de armazenamento configurados, URLs iCal configuradas, aparelho pareado na LAN. **Nenhuma telemetria.** |
| Logs de depuração | Nunca contêm conteúdo do usuário, tokens ou chaves |

**Por quê:** sem backend não há servidor para ser invadido. O risco passa a estar no aparelho e na nuvem do usuário, e a E2E cobre a nuvem.

---

## 7. Lembretes (Android)

O lembrete é crítico (princípio 3). Implementado num **plugin Kotlin próprio**, porque o plugin padrão do Tauri não basta.

| Recurso | Uso |
|---|---|
| `AlarmManager.setAlarmClock()` | Lembretes com horário. Fura o Doze e é tratado como despertador |
| `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` | Disparo no minuto exato |
| Ignorar otimização de bateria | Pedido explicitamente ao usuário, com explicação |
| `RECEIVE_BOOT_COMPLETED` | Reagendar tudo após reiniciar |
| `POST_NOTIFICATIONS` | Android 13+ |
| Notificação em tela cheia | Opcional, para lembretes estilo despertador |

**Tela "Diagnóstico de lembretes":** mostra cada permissão (✅/❌), abre o ajuste correspondente e dá instruções por fabricante (Xiaomi, Samsung etc.).

**Desktop:** notificações nativas com o app em execução (bandeja do sistema). Sem garantia com o app fechado no MVP.

**Fonte única:** o agendamento de alarmes é recalculado a partir do banco (idempotente) após sync, boot e alterações.

---

## 8. Calendários externos (somente leitura)

- **MVP:** leitura via **URL iCal secreta** (Google Calendar: "Endereço secreto no formato iCal"; Outlook: "publicar calendário"). Não exige OAuth nem escopo sensível.
- Eventos externos aparecem no Hoje e na Agenda com a cor da fonte e são somente leitura (`origem = ical:<fonte>`).
- Limitações aceitas: atraso de algumas horas na atualização do feed pelo Google. A URL é um segredo e fica no keystore.
- **Futuro:** API com `calendar.readonly` / Graph `Calendars.Read`; depois, talvez, escrita.

---

## 9. Autenticação com provedores

| Provedor | Desktop | Android |
|---|---|---|
| Google Drive | OAuth 2 + PKCE, navegador do sistema, redirect loopback `127.0.0.1` | **Authorization API do Google Play Services** via plugin Kotlin (o Google desativou o redirect por esquema customizado para novos clientes Android) |
| OneDrive (pós-MVP) | MSAL / PKCE | Redirect `msauth://` |

**Projeto Google Cloud (uso pessoal):** tela de consentimento "Externo", escopo `drive.file` (não sensível).

- Em modo "Teste", o refresh token expira em 7 dias.
- Para evitar isso, publicar "Em produção". Com escopos não sensíveis, não é preciso verificação. **Confirmar no spike.**

---

## 10. Formatos abertos e backup

- **Exportação:** Markdown (Caderno), JSON (tudo), ICS (Agenda).
- **Importação:** JSON da própria Prancheta (restauração).
- A exportação não depende de nuvem e funciona sempre.

---

## 11. Estrutura do repositório (proposta)

```
prancheta/
  apps/app/              # Tauri 2: frontend TS + src-tauri (Rust)
  packages/dominio/      # entidades, recorrência, regras anti-culpa (TS puro)
  packages/parser/       # linguagem natural pt-BR (TS puro, muito testado)
  packages/sync/         # HLC, log de operações, merge, provedores (TS puro)
  packages/cripto/       # wrappers libsodium
  plugins/android-*/     # plugins Kotlin: alarmes, voz, google-auth, saf
  design/                # tokens exportados do Penpot
  docs/                  # este documento, backlog, ADRs
```

Monorepo com **pnpm workspaces**. Os pacotes de domínio, parser e sync são puros (sem Tauri), o que permite testá-los rápido no Node.

---

## 12. Design e prototipação

- Ferramenta: **Penpot**, operado via MCP com Claude (skill `penpot-prancheta`).
- **Mobile first.** Toda tela é desenhada para celular e para desktop.
- **Design tokens** (cores, tipografia, espaçamentos, raios, claro e escuro) são a fonte única, exportados para `design/tokens` e consumidos como variáveis CSS.
- **Ritmo:** o design anda **uma sprint à frente** do código.
- Conteúdo real nos protótipos ("Lavar a louça 3/5"), nunca lorem ipsum.

---

## 13. Registro de decisões

| Data | Decisão | Motivo |
|---|---|---|
| 2026-12-12 | Tauri 2 + TS; plano B Flutter | Ecossistema de editores e produtividade com agentes |
| 2026-12-12 | Sem backend, nuvem do usuário | Privacidade, custo zero, filosofia do produto |
| 2026-12-13 | MVP é só para testes do autor, sem distribuição | Simplifica OAuth, permissões e verificação do Google |
| 2026-12-13 | Três tipos de recorrência; atrasos não acumulam | Público procrastinador; evitar culpa |
| 2026-12-13 | LWW por campo + HLC; Caderno por bloco | Simples e suficiente para um usuário só |
| 2026-12-13 | Log append-only por aparelho | Elimina conflito de arquivo em qualquer transporte |
| 2026-12-13 | Multi-provedor via `Espaco` + `ProvedorArmazenamento` desde o início | Usuários com planos gratuitos dividem dados entre nuvens |
| 2026-12-13 | Calendário externo só leitura via iCal no MVP | Sem OAuth sensível; resolve o caso de uso |
| 2026-12-13 | Sync LAN simples (ambos ligados, mesma rede, QR) no MVP; Syncthing não é dependência | Evitar dependência externa e manutenção de forks |
| 2026-12-13 | **Captura por voz é essencial**; Android `SpeechRecognizer` offline + parser pt-BR próprio | Experiência tipo Samsung Reminder, sem servidor |
| 2026-12-13 | Penpot via MCP; design uma sprint à frente | Dev solo; design não pode travar o código |
