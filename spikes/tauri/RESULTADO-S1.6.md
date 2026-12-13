# S1.6 · Editor TipTap no WebView — resultado

**Status:** ✅ digitação fluida nos dois, sem problema de teclado (IME). React e Svelte empatam na digitação
**Data:** 2026-12-13

## O que foi montado

- TipTap 3.35 (StarterKit + TaskList/TaskItem aninhável) numa página de ~5.000 palavras com títulos, parágrafos, listas e checklists (`src/editor/comum.ts`, conteúdo sempre igual).
- A **mesma página** em duas versões, cada uma no seu HTML:
  - **React 19** com `@tiptap/react` (`useEditor`, `shouldRerenderOnTransaction: false`): `editor-react.html`
  - **Svelte 5** com `@tiptap/core` direto, porque não há binding oficial: `editor-svelte.html`
- Medidor de latência de digitação: do `beforeinput` (o teclado entregou o texto) até o quadro seguinte à atualização do editor. Mostra mediana, p95 e máximo das últimas 200 teclas, e conta as composições de IME (teclado com sugestões).
- Botões: **Ir para o meio**, **Ir para o fim**, **Checklist**, **Zerar medição**.

## Tamanho do bundle (build de produção, gzip)

| Parte | Tamanho |
|---|---|
| TipTap + ProseMirror (comum aos dois) | 123,8 KB |
| Código da página React (React + ReactDOM + `@tiptap/react`) | 74,7 KB |
| Código da página Svelte (runtime do Svelte) | 13,5 KB |

O React soma ~61 KB gzip a mais que o Svelte. Num app local (sem download pela rede) isso pesa no tempo de abertura a frio (meta P8.3: < 1,5 s), não na banda.

## Roteiro (Android)

Em `spikes/tauri`:

```powershell
pnpm tauri android dev
```

Na tela inicial, seção **S1.6**: **Abrir em React** ou **Abrir em Svelte**. Fazer o mesmo roteiro nas duas, com o teclado que você usa no dia a dia (anotar qual: Samsung ou Gboard), com autocorreção e sugestões ligadas.

| # | Teste | Como | React | Svelte |
|---|---|---|---|---|
| E1 | Abrir | Anotar "montado em X ms" (abrir duas vezes, vale a segunda) | ✅ | ✅ |
| E2 | Rolar | Rolar do topo ao fim com o dedo: trava? | ✅ | ✅ |
| E3 | Meio | **Ir para o meio**, **Zerar medição**, digitar uma frase de ~15 palavras com sugestões e autocorreção | ✅ | ✅ |
| E4 | Fim | **Ir para o fim**, **Zerar medição**, digitar outra frase | ✅ | ✅ |
| E5 | IME | Durante E3/E4: a palavra sublinhada (composição) some, duplica letra, pula o cursor ou "come" a palavra ao aceitar uma sugestão? | ✅ | ✅ |
| E6 | Apagar | Segurar a tecla de apagar por ~2 s no meio do texto | ✅ | ✅ |
| E7 | Checklist | **Checklist** numa linha, marcar e desmarcar a caixa com o dedo | ✅ | ✅ |
| E8 | Enter em lista | Enter no fim de um item de lista e de checklist (cria item novo), Enter de novo (sai da lista) | ✅ | ✅ |
| E9 | Seleção | Tocar e segurar numa palavra, arrastar as alças de seleção, apagar | ✅ | ✅ |
| E10 | Sensação | Dá para escrever uma nota de verdade nisso? (sim / com ressalvas / não) | ✅ | ✅ |

Referência: abaixo de ~50 ms por tecla a digitação parece imediata; acima de ~100 ms começa a ser percebida.

## Medições

| | React | Svelte |
|---|---|---|
| Montagem (ms) | 250 | 134 |
| Roteiro inteiro (meio + fim): teclas | 145 | 194 |
| Mediana (ms) | 15 | 17 |
| p95 (ms) | 79 | 87 |
| Máximo (ms) | 154 | 16.616 ⚠️ |
| Composições de IME | 16 | 18 |
| Impressão do autor | "pareceu mais fluido" | "muito parecido" |

A medição foi feita no roteiro inteiro, sem separar meio e fim. Numa primeira rodada curta do React: 6 teclas, mediana 20 ms, p95 31 ms.

**Leitura:**

- **Digitação:** empate. Mediana 15–17 ms e p95 79–87 ms nos dois, abaixo do limiar em que a demora é percebida (~100 ms). As 16–18 composições de IME passaram sem nenhum dos problemas conhecidos do ProseMirror no Android (letra duplicada, cursor pulando, palavra comida).
- **Máximo de 16,6 s no Svelte:** é **erro do medidor**, não travamento. O medidor começa a contar no `beforeinput` e só para quando o documento muda; um `beforeinput` que não muda nada (apagar no início de um bloco, uma composição cancelada) deixa o relógio correndo até a próxima tecla, segundos depois. O autor achou os dois muito parecidos, sem citar travamento. Se o editor for medido de novo, descartar amostras acima de ~1 s.
- **Montagem:** o Svelte monta em quase metade do tempo (134 ms contra 250 ms) e o bundle é ~61 KB gzip menor. Os dois cabem na meta de abertura a frio (P8.3: < 1,5 s).
- **A favor do React:** o TipTap tem integração oficial (`@tiptap/react`: NodeViews em React, menus flutuantes, `useEditorState`). No Svelte é tudo à mão sobre o `@tiptap/core`, e o Caderno vai precisar de NodeViews para menções e vínculos (N6.4). É também o ecossistema onde agentes rendem mais (arquitetura §2).

## Aparelho

Samsung SM-M156B, Android API 36.

## Surpresas

- Nenhum problema de teclado: o risco mais conhecido do spike (IME no ProseMirror) não apareceu com o teclado do aparelho (não anotado qual).
- O medidor de latência tem o furo descrito acima (máximo de 16,6 s).
