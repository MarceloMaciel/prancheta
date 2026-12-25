---
name: penpot-prancheta
description: Desenhar, revisar ou ajustar telas, componentes e design tokens da Prancheta no Penpot via MCP. Use quando o usuário pedir para prototipar uma tela, criar ou mudar tokens (cores, tipografia, espaçamento), montar componentes, revisar o arquivo do Penpot ou exportar tokens para o código.
---

# Penpot — Prancheta

Você opera o Penpot via MCP para desenhar a Prancheta. Antes de desenhar, leia `docs/arquitetura.md` (§1 Visão e princípios, §12 Design) e a sprint relevante em `docs/backlog.md`.

Para a estrutura do arquivo (páginas, nomes, níveis atômicos, variantes, bibliotecas), siga também a skill `penpot-atomic-design:penpot-atomic-design`. Esta skill traz o que é específico da Prancheta.

## Antes de qualquer desenho

1. **Confirme a conexão MCP** listando as ferramentas do Penpot disponíveis e o arquivo/projeto aberto. Se o MCP não estiver conectado, pare e diga isso ao usuário. Não invente resultado.
2. **Inspecione o estado atual** do arquivo (páginas, componentes, tokens existentes) antes de criar algo. Reuse o que existe e não duplique.
3. **Pergunte só o essencial**, se faltar: qual tela, qual plataforma (celular, desktop ou ambas), e qual história do backlog ela atende.

## Princípios visuais da Prancheta

Derivados dos princípios do produto. Use-os para decidir em caso de dúvida.

- **Pouco atrito:** a ação principal de cada tela fica a um toque, na zona do polegar no celular. O botão de captura (+ e microfone) está sempre visível.
- **Pouca culpa:** **nunca use vermelho para atraso.** Atrasos usam um tom neutro ou quente e suave. Vermelho fica reservado para ações destrutivas (apagar) e erros reais.
- **Calma:** muito espaço em branco, poucas cores de destaque, hierarquia por tipografia e peso, não por bordas e caixas.
- **Progresso, não cobrança:** hábitos mostram "3/5 esta semana", e não "2 faltando".
- **Acessibilidade:** contraste AA no mínimo, alvos de toque de 44×44 ou mais, nunca depender só de cor.

## Tokens (fonte única)

- O MVP tem **um tema só, o Elétrico**, com modo claro e escuro (arquitetura §12.1). Papel e caneta e Maré, da página *Rascunhos*, foram cortados: não desenhe para eles.
- Organize em conjuntos: `base` (paleta crua do Elétrico, tipografia, escala de espaçamento e raios) e `tema/<nome>/<modo>` (ex.: `tema/eletrico/escuro`) com os tokens semânticos (`cor.fundo`, `cor.superficie`, `cor.texto.principal`, `cor.acento`, `cor.atraso-suave`…). Configure no Penpot um tema por combinação tema/modo.
- **Todo conjunto `tema/*` tem exatamente os mesmos nomes de token.** Token novo entra no claro e no escuro de uma vez.
- No MVP, o conjunto do tema tem só cores. Tipografia (Atkinson Hyperlegible), tamanhos, espaçamentos e raios ficam em `base`. Temas que mudam a aparência inteira são pós-MVP (arquitetura §12.1).
- Componentes usam **apenas tokens semânticos**, nunca valores crus. Ao terminar uma tela, alterne claro e escuro e confira contraste AA e atraso sem vermelho nos dois.
- Escala de espaçamento em múltiplos de 4. Tipografia com no máximo 5 tamanhos.
- **Exportação:** depois de mudar tokens, exporte para `design/tokens/` (JSON no formato de design tokens) e avise que o frontend consome esses arquivos como variáveis CSS, um bloco por `[data-tema][data-modo]`. Se a exportação via MCP não for possível, gere o JSON a partir dos valores lidos do arquivo e salve no repositório.

## Telas

- **Mobile first:** desenhe primeiro o celular (360×800), depois o desktop (1280×800).
- Nomeie os boards como `<Tela> / <Plataforma> / <Estado>`, por exemplo `Hoje / Celular / Vazio` e `Captura / Celular / Ouvindo`.
- **Sempre desenhe os estados:** padrão, vazio (primeiro uso, com tom acolhedor), carregando/sincronizando, erro (quando houver) e, na captura por voz, ouvindo, processando e confirmação.
- **Conteúdo real em pt-BR**, nunca lorem ipsum. Use exemplos como:
  - "Lavar a louça · 3/5 esta semana"
  - "Pagar conta de luz · vence dia 10"
  - "Dentista · sex 14:00"
  - "Comprar pão · amanhã"
  - "Ligar pra mãe · lembrete 19:00"
- Telas do MVP (inclua o seletor de modo em Configurações): Hoje, Captura (texto e voz, com cartão de confirmação), Caixa de entrada, Lista de tarefas, Detalhe da tarefa (recorrência dos 3 tipos), Agenda (dia, semana, mês), Detalhe do evento, Caderno (árvore + página), Busca, Sync/Configurações, Diagnóstico de lembretes, Onboarding (senha + chave de recuperação), Pareamento LAN (QR).

## Ritmo de trabalho

- O design anda **uma sprint à frente** do código: durante a sprint N, desenhe as telas da sprint N+1.
- Trabalhe em incrementos pequenos: uma tela ou componente por vez. Ao terminar cada um, descreva o que foi criado e onde está no arquivo, e peça feedback antes de seguir.
- Não busque alta fidelidade em tudo. Se uma tela for simples ou derivada de outra, diga que ela pode ir direto para o código.

## Ao terminar

Informe ao usuário:
1. O que foi criado ou alterado (páginas, boards, componentes, tokens)
2. Decisões visuais tomadas e o motivo, ligadas aos princípios acima
3. Se os tokens mudaram, o caminho do arquivo exportado
4. Pendências e perguntas abertas

Se uma decisão de design afetar o produto (por exemplo, mudar o fluxo de captura), proponha registrar em `docs/arquitetura.md` §13.
