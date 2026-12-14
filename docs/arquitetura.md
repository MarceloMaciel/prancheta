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

O mesmo app serve para a vida pessoal e para o trabalho. Tudo (tarefas, eventos, páginas) pertence a uma **Área**, como Pessoal ou Trabalho, e **todas as telas têm um filtro de área**: ver tudo, só o pessoal ou só o trabalho (ver §3.5).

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
| Frontend | **TypeScript** + **React** (decidido no spike S1.6, §13) |
| Lógica de domínio | TypeScript, o máximo possível; Rust só onde for necessário |
| Código nativo Android | Plugins Tauri em **Kotlin**: alarmes, voz, OAuth Google, acesso a pastas |
| Banco local | **SQLite** (plugin SQL do Tauri), com migrações versionadas; escritas atômicas por um comando Rust `executar_lote` (§13) |
| Editor do Caderno | TipTap (ProseMirror) com `@tiptap/react`; validado no Android no spike S1.6 |
| Criptografia | libsodium: Argon2id + XChaCha20-Poly1305 |
| Plano B | ~~Flutter~~: descartado; o spike da sprint 1 aprovou o Tauri (*go*, §13) |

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
Espaco        id, nome, provedores[]                 -- onde os dados ficam (ver §5.5)
Area          id, nome, cor, icone?, apelidos[], ordem, arquivadaEm?  -- ex.: Pessoal, Trabalho (ver §3.5)
Configuracao  id (fixo, linha única), areaPadraoId         -- preferências que valem em todos os aparelhos
Tarefa        id, espacoId, areaId, titulo, notas?, quando (hoje|semana|algum_dia|null),
              prazo?, horarioAgendado?, recorrencia?, lembretes[], tags[],
              concluidaEm?, adiamentos, ordem
Ocorrencia    id, tarefaId, referencia (data|periodo), concluidaEm?, arquivadaEm?
Evento        id, espacoId, areaId, titulo, inicio, fim, diaInteiro, local?, notas?,
              recorrencia?, lembretes[], origem (local|ical:<fonte>)
Pagina        id, espacoId, areaId, paiId?, titulo, ordem    -- na subpágina, igual ao da raiz
Bloco         id, paginaId, tipo (paragrafo|titulo|checklist|lista|...), conteudo, ordem
Vinculo       id, origem(tipo,id), destino(tipo,id)  -- nota↔tarefa↔evento
Anexo         id, dono(tipo,id), nome, mime, tamanho, hash, provedorId
FonteCalendario id, nome, tipo (ical), urlSecretaRef (no keystore), cor, areaId, ultimaLeitura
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

### 3.5 Áreas e filtro de área

A **Área** é o agrupador maior do app: separa as frentes da vida da pessoa. O app já nasce com **Pessoal** e **Trabalho**; o usuário pode renomear, criar outras (ex.: Estudo, Casa) e arquivar. O nome é "área" e não "projeto" de propósito: vida pessoal não é projeto.

**Não existe item sem área.** Toda tarefa, evento, página e fonte de calendário tem exatamente uma área, desde a criação.

**O que pertence a uma área:**

| Item | Como recebe a área |
|---|---|
| Tarefa | Campo `areaId`. As ocorrências herdam da tarefa |
| Evento local | Campo `areaId` |
| Evento externo (iCal) | Herda da `FonteCalendario` (ex.: Google pessoal → Pessoal; Outlook → Trabalho) |
| Página do Caderno | A página raiz escolhe a área; subpáginas e blocos seguem a raiz. Mover uma página para outra raiz muda a área dela |

**Área não é tag.** Cada item tem **exatamente uma** área; tags são etiquetas livres, várias por item, que cruzam áreas. As duas coisas existem.

**Área não é Espaço.** Área é como a pessoa *vê e organiza*; Espaço é *onde os dados ficam* (provedor, criptografia, log de sync). No MVP há um espaço só, com todas as áreas dentro, então mudar um item de área é só editar um campo (uma operação LWW comum). No futuro, uma área poderá ser associada a um espaço próprio (ex.: Trabalho no OneDrive da empresa); aí mudar de área pode significar mudar de espaço, e isso será decidido quando chegar.

**Filtro de área:**

- Fica no **topo de todas as telas** (Hoje, Tarefas, Agenda, Caderno, Caixa de entrada, Busca), sempre visível, com as opções **Tudo** e uma por área.
- No MVP escolhe-se **Tudo ou uma área**. Combinar várias (ex.: Pessoal + Estudo) é ponto aberto.
- O filtro é **global**: trocar numa tela vale para todas.
- É **preferência do aparelho**, fora da sync, e é lembrado entre aberturas. Assim o PC do trabalho pode abrir em Trabalho e o celular em Tudo.
- Quando o filtro não é Tudo, a tela mostra isso de forma clara (nome e cor da área), para a pessoa nunca achar que algo sumiu.
- **O filtro nunca silencia lembretes.** Alarmes e notificações disparam para todas as áreas, independentemente do filtro (princípio 3). Silenciar uma área fora do horário de trabalho, se vier, será uma função separada e explícita.

**Área padrão:**

- Configuração do usuário: **área padrão para itens novos**. O padrão de fábrica é **Pessoal**.
- Todo item novo (tarefa, evento, página, captura que cai na Caixa de entrada) nasce na área padrão, a menos que a descrição indique outra ou o usuário troque antes de salvar.
- O filtro **não** decide a área do item novo. Se o item for salvo numa área que o filtro atual esconde, o app avisa ("Salvo em Pessoal") com um atalho para ver o item, para nada parecer sumido.
- A área padrão não pode ser arquivada; para arquivá-la, o usuário escolhe antes outra área padrão. Sempre existe pelo menos uma área ativa.
- A área padrão é **a mesma em todos os aparelhos**: fica na entidade `Configuracao` (linha única, ID fixo), que passa pelo log de operações e pelo merge LWW como qualquer dado. Diferente do filtro, que é por aparelho.

**Área pela descrição (MVP: menção explícita):**

- O parser reconhece uma **menção explícita** à área no texto: o nome ou um apelido da área (`Area.apelidos`), com ou sem `#`. Ex.: "#trabalho mandar relatório sexta", "ligar pro contador, trabalho". A menção sai do título.
- Sem menção reconhecida, vale a área padrão. Na dúvida, também vale a padrão: a captura nunca trava por causa da área (invariante 7).
- O cartão de confirmação **sempre mostra a área** e permite trocar com um toque antes de salvar.
- **Fora do MVP:** inferir a área pelo conteúdo sem menção (ex.: "reunião com o cliente" → Trabalho), por regras aprendidas ou modelo local.

**Apagar e sync:**

- Área não é apagada, só **arquivada**. Arquivar esconde os itens dela de todos os filtros sem apagar nada; desarquivar traz de volta. Assim nenhum item fica apontando para uma área que não existe.
- Pessoal e Trabalho são criadas com **IDs fixos** (constantes no código), não UUIDv7 aleatórios. Dois aparelhos que começam do zero e depois sincronizam não ficam com duas "Pessoal".
- Se a sync trouxer um item com uma área desconhecida (ainda não recebida), ele aparece na área padrão até a área chegar, sem mudar o dado gravado.

**Cor:** cada área tem uma cor, tirada de uma lista fechada de tokens semânticos (`cor.area.1`…`cor.area.N`) que funciona nos 3 temas, claro e escuro. Nunca vermelho (invariante 6). A cor nunca é o único sinal: vem com nome ou ícone.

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
| Voz no Android | **`SpeechRecognizer` nativo** via plugin Kotlin, com o **motor padrão do sistema** (`createSpeechRecognizer`), preferindo reconhecimento **offline** (`EXTRA_PREFER_OFFLINE`, pacote pt-BR) | Mesma experiência do Samsung Reminder, sem servidor próprio, funciona offline. No spike, o motor padrão pareceu mais rápido e errou menos que o `createOnDeviceSpeechRecognizer` |
| Confiança da voz | Ignorada: o motor devolve 0.00. Quem decide "entendi ou vai para a Caixa de entrada" é o parser | Medido no spike S1.2 |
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
- **Poucos arquivos por pasta** (spike S1.5: listar pasta no SAF custa ~2,5 ms por arquivo):
  - um arquivo de log **por rodada de sync**, com todas as operações dela, nunca um por operação;
  - a compactação mantém cada `logs/<aparelhoId>/` abaixo de ~200 arquivos;
  - o aparelho guarda no banco o último `seq` lido de cada outro aparelho e abre direto `<seq+1>.bin`; só lista `logs/` (uma entrada por aparelho) para descobrir aparelhos novos;
  - provedores que endereçam por ID (SAF, Google Drive) guardam um cache `caminho → ID`, para não listar uma pasta só para achar um arquivo.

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

- O conceito de **Espaço** separa os dados no armazenamento. Cada espaço aponta para **um ou mais provedores**. Não confundir com **Área** (§3.5), que organiza a visualização.
  - Exemplo (futuro): um espaço no Google Drive com a área Pessoal e outro no OneDrive com a área Trabalho.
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
| Som | **Notificação comum** (canal "Lembretes"): segue o volume de notificações e o modo silencioso. Sem modo despertador no MVP |

**Diagnóstico também mostra o som:** volume de notificações, modo da campainha e Não perturbe, porque um lembrete pode chegar mudo sem nenhuma permissão faltando.

**Tela "Diagnóstico de lembretes":** mostra cada permissão (✅/❌), abre o ajuste correspondente e dá instruções por fabricante (Xiaomi, Samsung etc.).

**Desktop:** notificações nativas com o app em execução (bandeja do sistema). Sem garantia com o app fechado no MVP.

**Fonte única:** o agendamento de alarmes é recalculado a partir do banco (idempotente) após sync, boot e alterações.

**Lembrete que venceu com o aparelho fora do ar** (reinício lento, atualização do sistema, bateria acabou): ao religar, o boot receiver avisa **sem precisar abrir o app**, com uma notificação simples "Era para 14h05", sem vermelho nem tom de cobrança. Vários vencidos viram **uma** notificação só ("3 lembretes enquanto o celular estava desligado"), e de uma recorrência só vale a ocorrência mais recente (invariante 6). O `BOOT_COMPLETED` só chega após o primeiro desbloqueio; tratar `LOCKED_BOOT_COMPLETED` com `directBootAware` para não depender disso.

---

## 8. Calendários externos (somente leitura)

- **MVP:** leitura via **URL iCal secreta** (Google Calendar: "Endereço secreto no formato iCal"; Outlook: "publicar calendário"). Não exige OAuth nem escopo sensível.
- Eventos externos aparecem no Hoje e na Agenda com a cor da fonte e são somente leitura (`origem = ical:<fonte>`).
- Cada fonte pode ser associada a uma área; seus eventos herdam essa área e respeitam o filtro (§3.5).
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

- **Exportação:** Markdown (Caderno), JSON (tudo), ICS (Agenda). Dá para exportar tudo ou só uma área.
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
- Conteúdo real nos protótipos ("Lavar a louça 3/5"), nunca lorem ipsum.
- **Ritmo:** o design anda **uma sprint à frente** do código.

### 12.1 Temas

O visual da Prancheta é **trocável por tema**. Trocar de tema é escolher outro conjunto de tokens. Nenhuma tela nem componente muda.

- **Temas do MVP**, vindos das três direções prototipadas no Penpot (página *Rascunhos*):
  - **Papel e caneta**: papel claro, tinta azul, atraso como marca-texto.
  - **Maré**: areia, céu e água, pouca saturação, sem branco nem preto puros, para conforto sensorial.
  - **Elétrico** (padrão): branco frio, carvão, azul forte e verde-lima. No escuro, o lima vira o acento.
- **Tema × modo:** cada tema tem modo **claro** e **escuro**. O modo segue o sistema por padrão e pode ser fixado pelo usuário.
- **O que o tema muda:** só cores (e, se preciso, raios e sombras). Tipografia (Atkinson Hyperlegible), escala de tamanhos, espaçamentos e alvos de toque são **comuns a todos os temas**, para o layout e a acessibilidade não dependerem do tema.
- **Estrutura dos tokens:** `base` (paleta crua de todos os temas, espaçamento, tipografia, raios) → `tema/<nome>/<modo>` (tokens semânticos: `cor.fundo`, `cor.superficie`, `cor.texto.principal`, `cor.acento`, `cor.atraso-suave`…). Componentes usam **só tokens semânticos**.
- **No código:** cada par tema/modo vira um bloco de variáveis CSS selecionado por atributo na raiz (`<html data-tema="mare" data-modo="escuro">`). Trocar de tema é trocar o atributo, sem recarregar. Nenhum valor de cor fixo em componente.
- **Regras que valem para todo tema:** atraso nunca é vermelho (invariante 6), contraste AA no claro e no escuro, nunca depender só de cor. Um tema novo só entra se passar nessas regras.
- **Preferência por aparelho:** tema e modo ficam nas preferências locais do aparelho, fora do log de operações. Cada aparelho pode ter o seu tema e a escolha não passa pela sync.
- **Ponto aberto:** temas criados pelo usuário (editor de cores) ficam fora do MVP.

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
| 2026-12-13 | **Temas trocáveis** (Papel e caneta, Maré, Elétrico), cada um com claro e escuro; preferência por aparelho, fora da sync | O autor gostou das três direções prototipadas; tokens semânticos tornam a troca barata |
| 2026-12-13 | **Elétrico é o tema padrão** no primeiro uso; tokens começam por ele | Escolha do autor |
| 2026-12-13 | **Áreas** (Pessoal, Trabalho, outras) como agrupador maior de tarefas, eventos e páginas, com **filtro de área em todas as telas**; área ≠ tag ≠ espaço; `projetoId` sai do modelo | O app serve para vida pessoal e trabalho, e o autor quer ver o dia só de uma frente ou de ambas. "Projeto" não serve para a vida pessoal |
| 2026-12-13 | Filtro de área é preferência do aparelho e **nunca silencia lembretes** | Nada pode deixar de lembrar por causa de um filtro esquecido |
| 2026-12-13 | **Não existe item sem área.** Item novo nasce na área padrão configurável (de fábrica: Pessoal), não na do filtro; menção explícita na descrição (`#trabalho`) troca a área; cartão de confirmação permite trocar; inferência por conteúdo fica fora do MVP | Decisão do autor: o padrão é previsível e a captura continua sem atrito |
| 2026-12-13 | Área padrão sincronizada (igual em todos os aparelhos), na entidade `Configuracao`; o filtro continua por aparelho | Decisão do autor |
| 2026-12-13 | Áreas só arquivam, nunca apagam; Pessoal e Trabalho com IDs fixos | Evita item órfão e áreas duplicadas na primeira sync |
| 2026-12-13 | **Lembrete toca como notificação comum**, não como despertador; notificação em tela cheia sai do MVP | Decisão do autor depois do spike S1.1 |
| 2026-12-13 | **Voz usa o motor padrão do sistema** (`createSpeechRecognizer` + `EXTRA_PREFER_OFFLINE`); confiança do motor é ignorada | Spike S1.2: mais rápido e mais preciso que o motor no aparelho; confiança sempre 0.00 |
| 2026-12-13 | **Lembrete vencido durante desligamento/reinício avisa atrasado** ao religar ("Era para 14h05"), sem abrir o app, agrupado numa notificação só; não some em silêncio | Decisão do autor após o spike S1.1: perder um lembrete em silêncio é pior que avisar com atraso |
| 2026-12-13 | **SQLite pelo `tauri-plugin-sql`**, sem transação aberta pelo frontend: a camada de operações grava a linha e a operação com HLC por um comando Rust `executar_lote([{sql, args}])`, que roda tudo numa transação do sqlx sobre o pool do plugin; `rusqlite` descartado por ora | Spike S1.4: CRUD e migração ok no Windows e no Android; o plugin usa um pool de conexões, então `BEGIN`/`ROLLBACK` em chamadas separadas só funciona por sorte. A lógica fica em TS e o Rust só garante a atomicidade |
| 2026-12-13 | **Sync com poucos arquivos por pasta:** um log por rodada de sync (não por operação), compactação abaixo de ~200 arquivos por pasta de aparelho, leitura direta de `<seq+1>.bin` sem listar a cada rodada, cache `caminho → ID` nos provedores SAF e Drive | Spike S1.5: gravar custa ~60 ms por arquivo, mas listar custa ~2,5 ms por arquivo (5,6 s com 2.300) e cresce com a pasta; o Drive também pagina listagens grandes |
| 2026-12-13 | **Go: segue com Tauri 2**; Flutter descartado | Spike da sprint 1: alarme exato (S1.1), voz offline (S1.2) e OAuth do Drive no Android (S1.3) passaram no aparelho real; SQLite (S1.4), pasta SAF (S1.5) e TipTap (S1.6) sem gambiarra. Pendente só a conferência do refresh token em 2026-12-20, que não bloqueia |
| 2026-12-13 | **Frontend em React** (F1.4) | Spike S1.6: digitação empatada com o Svelte (mediana 15 x 17 ms, p95 79 x 87 ms, IME sem problemas); o Svelte monta mais rápido (134 x 250 ms) e pesa ~61 KB gzip a menos, mas os dois cabem na meta de abertura. Pesou a integração oficial do TipTap (`@tiptap/react`, NodeViews para menções e vínculos do Caderno), o ecossistema onde agentes rendem mais e a impressão do autor de que o React pareceu mais fluido |
| 2026-12-13 | **Biome** para lint e formatação (TS, JSON, CSS); Markdown fora | Uma dependência só no lugar de ESLint + Prettier (manutenção de projeto solo); a documentação é prosa e fica sem formatador |
| 2026-12-13 | Pacotes TS do monorepo **sem build**: exportam o próprio `.ts` e o app os consome pelo Vite | Menos configuração; os pacotes só são usados dentro do monorepo |
| 2026-12-13 | `spikes/` fica no workspace do pnpm até ser apagada | O spike ainda é usado (refresh token da S1.3 em 2026-12-20); tirá-lo agora exigiria outro lockfile |
| 2026-12-13 | **HLC por campo numa coluna JSON `hlc` em cada linha** (`{campo: hlc}`), não numa tabela `campo_hlc` (F1.3) | O merge LWW cabe num `UPDATE` condicional só (`... WHERE json_extract(hlc, '$.campo') < ?`), então valor e HLC nunca divergem; o snapshot é a própria tabela; sem JOIN. Consultar por campo não é preciso: a tabela `operacao` cobre isso |
| 2026-12-13 | **Esquema v1 sem foreign keys**, tabelas `STRICT`, `DELETE` recusado por gatilho nas tabelas de dados e `operacao` append-only por gatilho | A sync pode trazer um item antes da área, tarefa ou página dele; os gatilhos fazem o banco garantir as invariantes 1 e 2 |
| 2026-12-13 | **Semente na migração v1** (espaço padrão, Pessoal, Trabalho, `configuracao`) com IDs fixos e `hlc` vazio, sem gerar operação | É idêntica em todos os aparelhos; HLC ausente perde para qualquer alteração real. É a única escrita de dados sincronizados fora da camada de operações (a outra exceção é a tabela local `preferencia_local`, que não sincroniza). O espaço padrão também tem ID fixo, pelo mesmo motivo das áreas |
| 2026-12-13 | HLC serializado como texto de largura fixa `<ms 15 dígitos>:<contador 5 dígitos>:<aparelhoId>` | A ordem de strings (JS e SQLite `BINARY`) é a ordem do HLC; comparação direta em SQL |
| 2026-12-13 | **Frontend só lê pelo plugin SQL:** a capability libera `sql:allow-load`, `allow-select` e `allow-close`, nunca `allow-execute`; escrita só pela fachada `apps/app/src/dados/escrita.ts` → `executar_lote`. `scripts/verificar-escrita.mjs` (no `pnpm verificar` e na CI) falha com SQL de escrita, `.execute(` ou `executar_lote` fora de `escrita.ts` e `packages/sync/src/lote.ts`. A fachada grava uma escrita por vez (fila), para a ordem do log seguir a do HLC (O2.0) | A permissão do Tauri fecha o `execute` do plugin, mas o `executar_lote` aceita qualquer SQL: a invariante 1 depende do check e da fachada. Os gatilhos do esquema (sem `DELETE`, `operacao` append-only) seguram o resto no banco |
| 2026-12-13 | **Lote da camada de operações (O2.0):** criação = um `INSERT` da linha com o HLC de todos os campos + uma operação por campo; alteração = por campo, `UPDATE` condicional pelo HLC do campo seguido de `INSERT INTO operacao … WHERE changes() = 1` | A operação só entra no log se o campo mudou, na mesma transação; o mesmo `UPDATE` condicional serve depois para aplicar operações remotas (Y3.1) |
| 2026-12-13 | **Preferências do aparelho numa tabela local `preferencia_local`** (migração 0002), fora da sync, começando pelo `aparelho_id`. O **último HLC não é gravado à parte:** é o `max(hlc)` de `operacao` ao abrir o app (O2.0) | O `aparelhoId` fica junto dos dados que ele assinou. O `max(hlc)` do log é gravado na mesma transação da escrita, então nunca fica para trás do relógio. Uma operação remota aplicada também entra em `operacao`, então avança o relógio da mesma forma |
| 2026-12-13 | **Migrações em `packages/dominio/sql/NNNN_*.sql`**, incluídas no Rust por `include_str!` e usadas pelos testes do Node; uma migração publicada **nunca muda**, mudança de esquema é sempre arquivo novo | Uma fonte só para o app e os testes; o sqlx guarda o checksum e recusa abrir um banco cuja migração aplicada mudou |
| 2026-12-13 | **Ordem das tarefas é global** (uma chave fracionária por tarefa, não uma por lista). Tarefa nova vai para o fim: chave depois da maior existente, apagadas incluídas. Empate de chave (dois aparelhos criando no fim offline) se desfaz pelo `id` (`ORDER BY ordem, id`). As regras de escrita do domínio devolvem só os campos que mudam, ou nada, e então nenhuma operação é gravada (T2.1) | Reordenar dentro de uma lista filtrada (Hoje, área) continua sendo mudar um campo só; incluir as apagadas evita reusar a chave de uma tarefa que a sync pode desapagar. Sem operação vazia, o log não cresce com cliques repetidos |
