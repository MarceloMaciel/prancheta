# Prancheta — Arquitetura e decisões

> Documento vivo. Toda decisão relevante entra aqui, com o motivo. Quando uma decisão mudar, atualize a seção e registre no [Registro de decisões](#13-registro-de-decisões).
>
> Última atualização: 2026-12-17

---

## 1. Visão

Prancheta é um app pessoal de organização para **pessoas que têm dificuldade em se organizar** (procrastinadores, desorganizados, quem nunca teve o hábito). Junta num só lugar:

| Módulo | O que guarda |
|---|---|
| **Tarefas** | Coisas a fazer sem horário marcado: com ou sem prazo, avulsas ou recorrentes |
| **Agenda** | Compromissos com horário marcado |
| **Caderno** | Páginas livres: estudo, listas, ideias, textos |

A porta de entrada do app é a tela **Hoje**, que junta os eventos do dia, as tarefas escolhidas para hoje e as recorrências do dia.

**Hábitos** e **Lembretes** também têm tela própria, mas **não são módulos com entidade nova**: são visões sobre tarefas recorrentes (§3.6 e §3.7). Assim cada coisa que a pessoa registra mora num lugar só.

O mesmo app serve para a vida pessoal e para o trabalho. Tudo (tarefas, eventos, páginas) pertence a uma **Área**, como Pessoal ou Trabalho, e **todas as telas têm um filtro de área**: ver tudo, só o pessoal ou só o trabalho (ver §3.5).

### Princípios (critério de desempate para qualquer decisão)

1. **Pouco atrito:** capturar algo em menos de 2 segundos, por texto ou **voz**.
2. **Pouca culpa:** nada de vermelho agressivo e nada de atraso que acumula. O app sugere, não cobra.
3. **Lembrar sem falhar:** um lembrete que não dispara é o pior bug possível.
4. **Dados do usuário:** local-first, criptografados, na nuvem que o usuário escolher, exportáveis em formato aberto.
5. **Sem backend:** o app não tem servidor próprio, nem agora nem depois.

### Fora de escopo do MVP

Diagramas e mapas mentais, escrita no Google/Outlook Calendar, iOS e macOS, colaboração entre pessoas, distribuição em loja, sync pela internet sem nuvem, widgets e janela compacta (§7.1), painel de estatísticas (§3.8).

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
Tarefa        id, espacoId, areaId, tipo (tarefa|lembrete), titulo, notas?,
              quando (hoje|semana|algum_dia|null), prazo?, horarioAgendado?, recorrencia?,
              lembretes[], tags[], concluidaEm?, adiamentos, adiadaAte?, ordem
Ocorrencia    id, tarefaId, referencia (unica|data|data-hora|periodo), concluidaEm?, arquivadaEm?,
              nota?, eventoOrigem? ({eventoId, inicio})   -- uma por conclusão (§3.8)
Evento        id, espacoId, areaId, titulo, inicio, fim, diaInteiro, local?, notas?,
              recorrencia?, lembretes[], origem (local|ical:<fonte>)
Pagina        id, espacoId, areaId, paiId?, titulo, ordem    -- na subpágina, igual ao da raiz
Bloco         id, paginaId, tipo (paragrafo|titulo|checklist|lista|...), conteudo, ordem
Vinculo       id, origem(tipo,id), destino(tipo,id)  -- nota↔tarefa↔evento
Anexo         id, dono(tipo,id), nome, mime, tamanho, hash, provedorId  -- arquivo no aparelho (§5.6)
FonteCalendario id, nome, tipo (ical), urlSecretaRef (no keystore), cor, areaId, ultimaLeitura
```

Regras transversais:

- **IDs:** UUIDv7 em tudo, gerados no aparelho. Única exceção: as ocorrências que o app cria sozinho têm ID determinístico (UUIDv5 de `tarefaId + referencia`), para dois aparelhos chegarem ao mesmo item (§3.3, §13).
- **Apagar:** sempre lógico (`apagadoEm`). Isso deixa uma "lápide" que permite propagar o apagamento.
- **Ordem em listas:** índice fracionário (string), para reordenar sem conflito.
- **Campos de sync** em toda linha: `hlc` da última alteração por campo (ver §5).

### 3.3 Recorrência de tarefas: três tipos

| Tipo | Exemplo | Próxima ocorrência |
|---|---|---|
| `data_fixa` | Conta de luz todo dia 10 | Calculada pelo calendário (RRULE), independente de quando foi concluída |
| `apos_conclusao` | Trocar escova 3 meses após a última troca | A partir da data em que foi concluída |
| `frequencia` | Louça 5x/semana | Meta por período; o Hoje mostra o progresso (3/5) |

**Regra anti-culpa:** recorrência perdida **não acumula**. Só aparece a ocorrência atual; as não feitas são arquivadas em silêncio (`arquivadaEm`).

- **`data_fixa`:** a atual é a da data mais recente até hoje e vale **até a próxima chegar** (a conta do dia 10 continua visível até o dia 10 do mês seguinte; a louça diária vira a cada dia). O app cria a ocorrência de cada data sozinho, ao abrir e ao virar o dia, com ID determinístico; as datas puladas nunca são criadas. Concluir com a atual já feita adianta a próxima, uma só.
- **`apos_conclusao` e `frequencia`:** não há ocorrência pendente; a próxima data e o progresso do período saem das conclusões, então não há o que arquivar (§3.8).

**Extensões da `data_fixa` para os lembretes (§3.7):** a recorrência pode ter **término** (por número de vezes ou por data, como COUNT/UNTIL do RRULE) e **vários horários no dia** (lista de horários ou intervalo em horas, como "de 8 em 8 horas"). A ocorrência de um horário usa `referencia` com data e hora (`2026-12-17T08:00`). O formato JSON da recorrência já nasce com espaço para esses campos (T2.5), mas eles só são implementados na A4.8.

### 3.4 Adiar sem culpa

Cada adiamento incrementa `adiamentos`. A partir do 3º, o app pergunta com gentileza: quebrar em partes, mover para "Algum dia" ou apagar. O app nunca usa vermelho para indicar atraso.

Adiar não muda o `quando`: grava em `adiadaAte` o dia em que a tarefa volta (Hoje → amanhã; Esta semana → a próxima segunda). Até lá ela some das listas, e o resumo diz quantas estão adiadas; no dia, volta sozinha, sem marca. Escolher o `quando` à mão cancela o adiamento.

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

**Cor:** cada área tem uma cor, tirada de uma lista fechada de tokens semânticos (`cor.area.1`…`cor.area.N`) que funciona no claro e no escuro. Nunca vermelho (invariante 6). A cor nunca é o único sinal: vem com nome ou ícone.

### 3.6 Hábitos: uma tela, não uma entidade

**Hábito é uma tarefa recorrente** do tipo `apos_conclusao` ou `frequencia`. Não existe tabela nem tipo "hábito": a tela **Hábitos** é uma visão sobre essas tarefas. A `data_fixa` (conta de luz) fica fora, porque é obrigação, não hábito.

| Tipo | O que a tela mostra | Exemplo |
|---|---|---|
| `apos_conclusao` | Ciclo, última vez e quanto falta ou quanto passou do ciclo | "Ir ao dentista · a cada 6 meses · última vez em 9 jun · passou 8 dias do ciclo" |
| `frequencia` | Progresso no período e total do ano | "Academia · 2/3 nesta semana · 94 vezes em 2026" |

- **A conta** é feita na leitura, sem campo novo: próxima = última conclusão (a `Ocorrencia` concluída mais recente) + intervalo; passou = hoje − próxima.
- **Texto e cor sem culpa** (invariante 6): nada de vermelho nem de "atrasado". "Passou 8 dias do ciclo" usa `cor.atraso-suave`. O total do ano é para celebrar, não para cobrar: a tela mostra o que foi feito, nunca o que faltou.
- **Registrar com data passada:** concluir pode informar a data ("fui ao dentista em março"). Sem isso, todo hábito começa sem "última vez".
- **Todas as tarefas `apos_conclusao` e `frequencia` aparecem** na tela. Um campo para esconder alguma (`acompanhar`) só entra se o uso real pedir.

**Compromisso ligado a um hábito:** "Dentista 14h" e "Academia seg/qua/sex 7h" são Eventos, mas o hábito é a Tarefa. A ligação usa a entidade `Vinculo` (evento ↔ tarefa).

- Depois que um evento ligado termina, o Hoje mostra um cartão gentil: "Foi à academia?". O "sim" **conclui o hábito** com a data do evento e grava `eventoOrigem` (evento e início da instância) na `Ocorrencia`. É assim que um compromisso é "concluído": a conclusão mora no hábito, e o `Evento` não ganha campo novo.
- Num evento recorrente, cada instância é perguntada uma vez; `eventoOrigem` impede perguntar de novo a mesma instância.
- O "não" só esconde o cartão naquele aparelho (preferência local) e não grava nada.
- O cartão aparece só para eventos que terminaram nas últimas 24 h, para nunca virar uma fila de pendências.
- Compromisso **sem** hábito ligado continua sem conclusão. Isso pode mudar depois do uso real.

### 3.7 Lembretes de tratamento: tarefa com `tipo = lembrete`

"Estou tomando um antibiótico por 7 dias, de 8 em 8 horas" é uma tarefa recorrente `data_fixa` com **vários horários no dia** e **término** (§3.3). Não é entidade nova: é uma `Tarefa` com `tipo = lembrete`.

- **Onde aparece:** na seção **Lembretes** e no Hoje (as doses do dia). **Não aparece** nas listas de Tarefas (Hoje / Esta semana / Algum dia, Caixa de entrada), para não poluir.
- **Criar fácil:** um assistente ("o quê, de quantas em quantas horas ou em quais horários, por quantos dias") e o parser de captura ("amoxicilina de 8 em 8 horas por 7 dias", §4.2) geram a mesma tarefa.
- **Cada dose é uma ocorrência**, com `referencia` de data e hora. Tocar na notificação abre o app direto na dose, com o botão "Tomei".
- **Anti-culpa** (invariante 6): dose perdida é arquivada em silêncio, como qualquer recorrência, e o app não insiste até confirmar (a notificação é comum, §7). O histórico mostra o que foi tomado ("19 de 21 doses"), sem destacar o que faltou.
- **Ao terminar** o período, o lembrete sai da seção sozinho e fica no histórico.
- **"Tomei" direto na notificação**, sem abrir o app, fica no pós-MVP: depende de gravar fora da camada TS (ponto aberto em §7.1).

### 3.8 Nota de conclusão e histórico

**Toda conclusão gera uma `Ocorrencia`**, inclusive a de tarefa avulsa (`referencia = 'unica'`, com ID determinístico a partir da tarefa; concluir de novo depois de desfazer reaproveita a mesma linha). Assim o histórico tem um formato só para tarefa avulsa, recorrente, hábito e lembrete.

- Na `apos_conclusao` e na `frequencia`, cada conclusão é uma ocorrência nova com **UUIDv7** e `referencia` = dia em que foi feita (3/5 = três concluídas no período). A próxima data e o progresso saem da leitura; nenhuma ocorrência pendente é gravada para esses tipos. O **ID determinístico** por `tarefaId + referencia` fica só para as ocorrências que o app cria sozinho: a atual da `data_fixa` (T2.8) e a `unica` da tarefa avulsa (T2.13).
- **Concluir com data passada** ("fiz ontem"): `referencia` guarda o dia em que foi feito; `concluidaEm` guarda o instante em que a conclusão foi registrada.
- **Desfazer** a conclusão de uma recorrente apaga logicamente aquela ocorrência (`apagadoEm`); a "última vez" volta a ser a anterior.

- **Nota de conclusão:** campo `nota` na `Ocorrencia`. É a nota **daquela vez** ("dentista disse para voltar em 4 meses"); o `notas` da Tarefa continua sendo a descrição do item.
- **Concluir continua sendo um toque.** A nota é opcional: o aviso "Desfazer" ganha um "+ nota", e a nota também pode ser escrita depois no histórico.
- **Anexo pequeno** na conclusão: `Anexo` com dono `ocorrencia`, guardado no aparelho (§5.6). Chega depois da infraestrutura de anexos (N6.6).
- **Histórico por item:** lista das conclusões com data, intervalo desde a anterior, nota e anexos. Serve aos hábitos ("como foi da última vez") e aos lembretes.
- **Painel ao longo do tempo** (mapa de calor, totais por hábito) e **padrões** ("você costuma ir à academia terça e quinta") ficam no pós-MVP. Os dados já existem nas ocorrências. A mesma regra vale: mostrar o que foi feito, nunca o que faltou. Gráficos em SVG próprio, sem dependência nova.

### 3.9 Rotina: tarefa com parte do dia

**Rotina é o que a pessoa faz todo dia, sem precisar decidir** ("tomar café", "arrumar a cama", "separar a roupa de amanhã"). Não é entidade nova: é uma `Tarefa` recorrente `data_fixa`, **diária ou semanal com dias** (ex.: seg a sex), com o campo **`rotina`** preenchido: `manha`, `tarde`, `noite` ou `qualquer_hora`. Vazio, não é rotina. A marca é explícita porque nem toda tarefa diária ou semanal é rotina.

| | Pergunta que responde | Recorrência |
|---|---|---|
| **Rotina** | O que faço todo dia, sem pensar? | `data_fixa` diária ou semanal com dias |
| **Hábito** (§3.6) | Quanto tenho feito? Há quanto tempo? | `frequencia`, `apos_conclusao` |
| **Lembrete** (§3.7) | Qual é a dose de agora? | `data_fixa` com horários e término |

**"Inegociável" descreve o app, não a pessoa** (princípio 2, invariante 6):

- **Aparece sempre** nos seus dias, sem ser escolhida. Não tem "Adiar" nem sugestão de adiamento (§3.4) e não conta nas 3 prioridades do dia (H5.2).
- **Vale só no próprio dia.** Diferente da `data_fixa` comum, que fica visível até a próxima data (§3.3), a rotina não feita sai na virada do dia: a de sexta não aparece no sábado. Concluir a de hoje não adianta a próxima.
- **Recomeça limpa.** Sem sequência quebrada, sem contar o que faltou, sem vermelho.

**Onde aparece:** num bloco próprio no **Hoje**, que mostra a parte do dia atual e recolhe quando tudo está feito ("Manhã feita"). Não é aba nova. **Não aparece** nas listas de Tarefas nem na tela Hábitos. Respeita o filtro de área.

**Aviso opcional por bloco**, não por item ("Rotina da manhã" às 7h), com a garantia da §7 e em todas as áreas, qualquer que seja o filtro. Um aviso por item viraria ruído e enfraqueceria os lembretes importantes.

**Começar pequeno:** o app sugere até 3 itens por parte do dia, sem impedir mais.

**Fora do MVP:** sequências, estatísticas e modelos prontos de rotina.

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
- "amoxicilina de 8 em 8 horas por 7 dias" → Lembrete de tratamento (§3.7): diário, 3 horários, termina em 7 dias
- "tomar vitamina às 8h e às 20h por 30 dias" → Lembrete de tratamento com dois horários fixos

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

### 5.6 Anexos: no aparelho primeiro, na nuvem se a pessoa quiser

Anexos seguem o local-first: o arquivo **mora no aparelho** em que foi anexado, e a nuvem é opcional.

- **Guardar:** o arquivo vai para a pasta de dados do app, com o nome igual ao `hash` do conteúdo. A linha `anexo` (nome, mime, tamanho, hash) passa pela camada de operações como qualquer dado; o arquivo não.
- **Sem sync configurada,** o anexo existe só naquele aparelho, e funciona assim para sempre. `provedorId` fica `local`.
- **Com sync** (Google Drive; OneDrive no pós-MVP), o arquivo sobe **criptografado** (E2E, como os logs) para `<espaco>/anexos/<aparelhoId>/<hash>.bin`. A pasta é do aparelho que anexou, para nenhum aparelho escrever arquivo de outro (invariante 3). Os anexos podem ir para um provedor diferente do dos dados (§5.5).
- **Nos outros aparelhos,** a linha chega pela sync e o arquivo é baixado quando a pessoa abre o anexo (ou antes, com Wi-Fi). Enquanto não chega, aparece um marcador com nome e tamanho, nunca um erro.
- **Sync pela LAN** (§5.4) também leva os arquivos, pelo mesmo canal.
- **Limite** para anexo de conclusão (§3.8): pequeno, a definir na história (proposta: 10 MB por arquivo). Imagens podem ser reduzidas ao anexar.
- **Apagar** é lógico na linha (invariante 2); o arquivo local e o da nuvem são removidos depois, pelo aparelho dono, na compactação.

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

**Lembretes de tratamento** (§3.7) geram vários alarmes por dia. O agendamento continua idempotente a partir do banco (invariante 8), mas agenda só uma janela próxima (ex.: as próximas 48 h) e completa ao abrir o app, no boot e a cada disparo. Tocar na notificação de uma dose abre o app nela, com "Tomei".

**Lembrete que venceu com o aparelho fora do ar** (reinício lento, atualização do sistema, bateria acabou): ao religar, o boot receiver avisa **sem precisar abrir o app**, com uma notificação simples "Era para 14h05", sem vermelho nem tom de cobrança. Vários vencidos viram **uma** notificação só ("3 lembretes enquanto o celular estava desligado"), e de uma recorrência só vale a ocorrência mais recente (invariante 6). O `BOOT_COMPLETED` só chega após o primeiro desbloqueio; tratar `LOCKED_BOOT_COMPLETED` com `directBootAware` para não depender disso.

### 7.1 Widgets e janela compacta (pós-MVP, baixa prioridade)

| Plataforma | O quê | Como |
|---|---|---|
| Android | Widget **só de leitura** com o resumo do dia (eventos, tarefas de hoje, doses, hábitos) | Kotlin lê o SQLite direto, só leitura. Tocar no widget abre o app. O app pede atualização do widget depois de cada escrita e de cada sync |
| Windows e Linux | **Janela compacta** aberta pela bandeja, com o mesmo resumo | Janela Tauri pequena, com o mesmo React. Ali dá para concluir, porque a escrita passa pela camada de operações de sempre |

- **Widget nativo do Windows 11 descartado:** exige app empacotado em MSIX e o Windows App SDK, fora da stack.
- O widget respeita o filtro de área do aparelho e não registra conteúdo do usuário em log (invariante 4).
- **Ponto aberto: gravar fora do app.** Concluir pelo widget Android ou "Tomei" direto na notificação exigiria gravar em Kotlin, longe da camada de operações em TS (invariante 1). A proposta é uma **fila de ações nativas**: o Kotlin anota a ação ("concluir X às 14h05") e mostra o item como feito, e a camada TS a aplica como operação comum na próxima abertura do app. Ainda não decidida; só é preciso quando uma dessas funções entrar.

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

**Projeto Google Cloud no MVP:** tipo de usuário **Pessoal**, escopo `drive.file` (não sensível).

- Só a conta Google que criou o projeto consegue entrar. Não exige publicação nem verificação e, segundo o Google, não tem a expiração de 7 dias do "Externo" em "Teste". Conferência em 2027-01-02 (S2.1).
- O tipo não muda depois de criado: um projeto "Externo" não vira Pessoal, nem o contrário.
- O consentimento vale para o projeto: depois do login no desktop, o Android autorizou sem pedir nada (2026-12-25).
- **Se o app for distribuído:** criar um projeto "Externo" "Em produção", com página inicial e Política de Privacidade públicas (rascunhos em `site/`, ainda não publicados; rever a política antes), e trocar as credenciais. Só a conexão com o Drive depende disso; o uso sem nuvem, não. Com `drive.file`, o projeto novo não enxerga os arquivos do antigo: os dados são reenviados a partir do aparelho.

---

## 10. Formatos abertos e backup

- **Exportação:** Markdown (Caderno), JSON (tudo), ICS (Agenda), com os anexos como arquivos comuns. Dá para exportar tudo ou só uma área.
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

O MVP nasce com **um tema só, o Elétrico**, em modo claro e escuro. O visual é feito de tokens, então um tema novo é outro conjunto de tokens: nenhuma tela nem componente muda.

- **Elétrico:** branco frio, carvão, azul forte e verde-lima. No escuro, o lima vira o acento. As outras duas direções do Penpot (Papel e caneta, Maré) foram cortadas em 2026-12-25 (§13).
- **Tema × modo:** o Elétrico tem modo **claro** e **escuro**. O modo segue o sistema por padrão e pode ser fixado pelo usuário. No pós-MVP, um tema pode declarar **um modo só** (ex.: terminal, só escuro); com ele ativo, o seletor de modo fica travado.
- **O que o tema muda:** a **aparência inteira**, não só as cores. A meta é caber num tema a "vibe" de um Windows 3.0, um terminal, *Serial Experiments Lain* ou Frutiger Aero: preenchimento (cor, degradê, textura, imagem), borda e relevo, raio, sombra e brilho, fonte, conjunto de ícones e efeitos (ex.: scanlines, desfoque). No MVP, o Elétrico só usa cores e raios; o resto chega com o formato de tema.
- **O que o tema não muda:** layout, navegação, textos, escala de tamanhos, espaçamentos e alvos de toque. O tema muda a aparência, não onde as coisas ficam. A fonte padrão é a Atkinson Hyperlegible.
- **Estrutura dos tokens:** `base` (paleta crua, espaçamento, tipografia, raios) → `tema/<nome>/<modo>` (tokens semânticos: `cor.fundo`, `cor.superficie`, `cor.texto.principal`, `cor.acento`, `cor.atraso-suave`…). Componentes usam **só tokens semânticos**.
- **No código:** cada par tema/modo vira um bloco de variáveis CSS selecionado por atributo na raiz (`<html data-tema="eletrico" data-modo="escuro">`). O `data-tema` é fixo no `index.html`; o app só troca o `data-modo`, sem recarregar. Nenhum valor de cor fixo em componente.
- **Regras que valem para todo tema:** atraso nunca é vermelho (invariante 6), contraste AA em cada modo que o tema tiver, foco sempre visível, nunca depender só de cor. Texto sobre imagem ou degradê precisa de um fundo que garanta o contraste. Animação respeita a opção de reduzir movimento do sistema. Um tema novo só entra se passar nessas regras.
- **Preferência por aparelho:** o modo fica nas preferências locais do aparelho, fora do log de operações, e não passa pela sync. Valerá o mesmo para o tema, quando houver mais de um.
- **Tema por código (já dá, só cores):** um conjunto de tokens novo e a troca do `data-tema`. Passo a passo em `design/README.md`.
- **Tema da comunidade (pós-MVP): pacote importável**, com um JSON e os arquivos dele (fontes, imagens). Só dados, nunca código nem CSS livre.
  - O JSON descreve a aparência por **tipo de peça** (fundo da tela, cartão, botão, campo, barra, folha), e escolhe ícones e efeitos de uma lista do app. O app gera o CSS.
  - O app valida antes de aceitar: peças e cores completas, valores do tipo certo, regras acima, limite de tamanho, nenhum endereço externo (invariante 5). Guarda no aparelho e aplica antes do primeiro desenho.
  - O seletor de tema volta aos Ajustes junto. Um editor visual pode vir depois, sobre o mesmo formato.
  - **Prova do formato:** um tema Windows 3.0 feito por código, antes da importação.
- **Preparo desde já:** telas novas reutilizam as classes comuns de botão, campo e cartão, em vez de estilo próprio. É o que deixa barata a camada por tipo de peça.
- **Descartado: plugins que executam código.** Um plugin poderia ler o conteúdo do usuário e escrever fora da camada de operações (invariantes 1, 4 e 5), e exigiria API estável, isolamento e revisão de segurança.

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
| 2026-12-17 | **Hábito é uma tela, não uma entidade:** visão sobre tarefas `apos_conclusao` (ciclo, última vez, quanto passou) e `frequencia` (progresso, total do ano); a `data_fixa` fica fora; concluir aceita data passada (§3.6) | Decisão do autor depois da avaliação de 2026-12-17: o modelo já tinha tudo; uma entidade nova confundiria tarefa, compromisso e hábito |
| 2026-12-17 | **Compromisso é concluído quando ligado a um hábito:** `Vinculo` evento ↔ tarefa; depois do evento, o Hoje pergunta "Foi?" e o "sim" conclui o hábito com `eventoOrigem` na `Ocorrencia`; o `Evento` não ganha campo; o "não" não grava nada (§3.6) | O autor quer ver, por exemplo, quantas vezes foi à academia no ano. A conclusão mora num lugar só, o hábito |
| 2026-12-17 | **Toda conclusão gera uma `Ocorrencia`** (tarefa avulsa com `referencia = 'unica'` e ID determinístico) e a nota de conclusão é o campo `nota` dela; `notas` da Tarefa continua sendo a descrição (§3.8) | Nota e anexo são de cada vez, não do item; um formato só de histórico para avulsa, recorrente, hábito e lembrete. O ID determinístico entra junto do registro da T2.8 |
| 2026-12-17 | **Lembrete de tratamento é `Tarefa` com `tipo = lembrete`**, recorrência `data_fixa` com término (COUNT/UNTIL) e vários horários no dia; fora das listas de Tarefas, com seção própria; criado por assistente ou pelo parser; dose perdida arquiva em silêncio (§3.7) | Evita duplicar recorrência, alarme e histórico numa entidade nova. O formato da recorrência reserva os campos já na T2.5 |
| 2026-12-17 | **Anexos local-first:** arquivo no aparelho, nomeado pelo hash; na nuvem só se houver sync, criptografado, em `<espaco>/anexos/<aparelhoId>/`; download sob demanda nos outros aparelhos (§5.6) | O app é offline e a nuvem é opcional; a pasta por aparelho mantém a invariante 3 |
| 2026-12-17 | **Recorrência `data_fixa` com subconjunto próprio de RRULE**, sem a biblioteca `rrule`: diária, semanal com dias, mensal (dia N ou último) e anual, em `packages/dominio/src/recorrencia`. Datas são `AAAA-MM-DD` locais e as contas usam `Date.UTC` (sem horário de verão); o fuso só entra em `dataLocalDe(instante)`. Dia N que não existe no mês cai no último dia (31 → 30 de abril; 29/fev → 28/fev), em vez de pular o mês como o RRULE. A `data_fixa` tem `inicio` obrigatório (primeiro dia possível e base do término por vezes). Término por vezes junto de vários horários no dia é recusado até a A4.8 decidir se conta doses ou dias (T2.5) | Sem dependência nova para manter; o subconjunto cabe em ~60 linhas e será reaproveitado nos eventos (A4.2). Pular o mês faria uma conta "todo dia 31" sumir em silêncio em fevereiro |
| 2026-12-17 | **Ocorrências de `apos_conclusao` e `frequencia` têm UUIDv7, uma por conclusão**, com `referencia` = dia em que foi feita (data informada pelo usuário ou hoje) e `concluidaEm` = instante do registro; próxima data e progresso são calculados na leitura; desfazer apaga logicamente a ocorrência. ID determinístico só para as ocorrências criadas pelo app (atual da `data_fixa`, T2.8; `unica` da avulsa, T2.13) (T2.6, §3.8) | Decisão do autor: duas conclusões offline em aparelhos diferentes são duas conclusões de verdade, não uma colisão; evita sequência no ID e resolve a dúvida da T2.7. Data passada sem campo novo e sem instante fictício |
| 2026-12-17 | **Ocorrência da `data_fixa` com ID determinístico UUIDv5** (RFC 9562, SHA-1 próprio em `uuid.ts`, sem dependência) do nome `ocorrencia:<tarefaId>:<referencia>` no namespace fixo `6441e667-c35e-4836-bc12-8a30525b173a`, que nunca muda. A ocorrência atual é a da data mais recente até hoje (`dataFixaAnterior`) e vale até a próxima chegar; `garantirOcorrenciaAtual` cria a atual se não existe e arquiva as anteriores não feitas, e roda ao abrir o app, ao virar o dia (temporizador até a meia-noite local, no máximo 1 h) e ao voltar ao primeiro plano. Concluir com a atual feita adianta a próxima (uma só); desfazer limpa `concluidaEm` e a linha é reaproveitada. A tarefa recorrente em si nunca fica concluída (T2.8) | Decisão do autor: arquivar na virada do dia esconderia a conta não paga no dia 11. O ID determinístico evita duas ocorrências iguais depois da sync; UUIDv5 é padrão e o SHA-1 aqui não tem papel de segurança. A garantia lê todas as ocorrências das tarefas de data fixa; filtrar por data fica para quando o volume pedir |
| 2026-12-17 | **Widget Android só de leitura e janela compacta na bandeja (Windows e Linux), no pós-MVP**; widget nativo do Windows 11 descartado; gravar fora da camada TS (fila de ações nativas) fica em aberto (§7.1) | Decisão do autor: baixa prioridade. Só leitura não toca na invariante 1; a janela Tauri reaproveita o React |
| 2026-12-17 | **Adiar grava `adiada_ate`** (data local, migração 0003), campo sincronizado separado de `horario_agendado`; o `quando` não muda (Hoje volta amanhã, Esta semana volta na próxima segunda); a adiada some das listas até a data e o resumo conta quantas; escolher o `quando` à mão limpa `adiada_ate`; `adiamentos` nunca zera. "Quebrar" cria as partes na mesma área e com o mesmo `quando` e só depois apaga a original (T2.9, §3.4) | Decisão do autor: `horario_agendado` é da Agenda e dos lembretes (A4); misturar "adiada" com "agendada" confundiria os alarmes. Sumir até a data é o "continua Hoje no dia seguinte" do critério, sem uma seção a mais |
| 2026-12-17 | **Concluir a avulsa grava a tarefa e a ocorrência `unica` numa transação só** (`gravarJuntas` em `dados/escrita.ts`, um HLC por escrita, na ordem); a marca `concluidaEm` da tarefa continua, porque as listas leem dela. **Desfazer decide pelo ID**: ocorrência de ID determinístico (`unica` e a da data) tem `concluidaEm` limpo e guarda a nota; a de UUIDv7 é apagada logicamente. Nota de conclusão com até 500 letras, sem espaços nas pontas; vazio limpa (T2.13, §3.8) | Concluir não pode deixar a tarefa marcada sem a ocorrência, nem o contrário. Decidir pelo ID, e não pela recorrência de agora, acerta mesmo se a tarefa mudou de tipo depois de concluída. Na recorrente desfeita a nota fica na ocorrência apagada e não volta ao concluir de novo (é outra conclusão) |
| 2026-12-25 | **Rotina é `Tarefa` com o campo `rotina`** (`manha`, `tarde`, `noite`, `qualquer_hora` ou vazio), só em `data_fixa` diária ou semanal com dias; bloco próprio no Hoje, fora das listas de Tarefas e da tela Hábitos; sem adiar; vale só no próprio dia e recomeça limpa; aviso opcional por bloco, não por item (§3.9, H5.8) | Ideia do autor: o público precisa de um lugar para o que é diário e não se decide. A `data_fixa` ficava fora dos Hábitos e se misturava com contas e prazos. "Inegociável" vira comportamento do app, não cobrança (invariante 6) |
| 2026-12-25 | **Um tema só no MVP: Elétrico, claro e escuro.** Papel e caneta e Maré cortados; os Ajustes ficam só com o modo; tokens de prévia removidos. Tema novo de cores já é possível por código. Substitui a decisão de 2026-12-13 sobre os três temas (§12.1) | Decisão do autor: três temas multiplicavam por 3 o desenho e a conferência de cada tela. Os tokens semânticos já garantem a troca barata depois |
| 2026-12-25 | **Pós-MVP: tema muda a aparência inteira, não só cores** (relevo, textura, fonte, ícones, efeitos), num **pacote importável e validado**, só com dados, descrito por tipo de peça; layout e navegação ficam fixos; um tema pode ter um modo só. **Plugins que executam código e CSS livre descartados** (§12.1) | Ideia do autor: temas com "vibe" (Windows 3.0, terminal, Lain, Frutiger Aero). Dados bastam para isso; código de terceiros ameaça as invariantes 1, 4 e 5. Não se constrói agora para não atrasar o MVP |
| 2026-12-25 | **Instaladores num workflow manual do GitHub** (F2.0): NSIS no Windows, AppImage no Linux e APK só arm64. O APK é build de release **assinado com a chave de debug do autor**, no próprio workflow (`apksigner`), sem mexer no Gradle; sem cache de Rust nem action de terceiros além da do pnpm | O build de debug tem ~350 MB e é lento; o de release tem ~9 MB. A mesma chave do `tauri android dev` deixa instalar por cima sem perder dados. A chave definitiva fica para a P8.4 |
| 2026-12-25 | **Google Drive com projeto do tipo Pessoal no MVP**, no lugar do "Externo"; projeto "Externo" "Em produção" só se o app for distribuído (§9) | Só o autor usa o MVP. O "Externo" em "Teste" expira em 7 dias, e publicar exige página inicial e Política de Privacidade públicas |
| 2026-12-25 | **Merge pelo log inteiro do item (Y3.1):** `operacao` guarda toda operação recebida, inclusive a que perde o LWW e a de item, campo ou entidade ainda desconhecidos; a linha é o maior HLC de cada campo no log e só nasce quando há todos os campos obrigatórios. Sem tabela de pendentes. Operação malformada recusa o lote inteiro. Reaplicar o próprio log é seguro | A ordem de chegada deixa de importar e a alteração que chega antes da criação não se perde. O histórico de conflitos (Y3.5) já tem as perdedoras. Uma tabela de pendentes seria um segundo lugar para a mesma informação |
