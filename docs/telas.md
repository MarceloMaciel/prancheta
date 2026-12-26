# Telas e navegação

Arquitetura de informação da Prancheta (D2.1). As telas ficam no Penpot, arquivo *Identidade Visual*, páginas *Telas · Celular* e *Telas · Desktop*. Este documento registra **onde cada coisa fica**; o visual está no Penpot.

> Em construção: por enquanto registra a navegação e o acesso aos Ajustes. A lista completa de telas do MVP e o filtro de área por tela ainda faltam (D2.1).

## Navegação

### Celular: barra de abas

Cinco abas fixas no rodapé, nesta ordem: **Hoje**, **Entrada** (Caixa de entrada), **Tarefas**, **Agenda** e **Caderno**. A barra de captura (texto + voz) fica logo acima das abas em todas elas.

Não cabe uma sexta aba. Por isso, **Ajustes não é aba**.

### Desktop: barra lateral

A barra lateral tem os mesmos cinco destinos, com "Caixa de entrada" escrito por extenso, e **Ajustes no rodapé**, separado dos outros. O item ativo usa `cor.acento`.

Quando a área das telas passa de 72rem (monitor grande em tela cheia), o conteúdo vai para o centro, com até 120rem: as seções de Tarefas ficam lado a lado, a Caixa de entrada vira grade e a barra de captura fica no centro. Formulários (Ajustes) continuam estreitos. Abaixo disso, uma coluna só.

## Ajustes

- **Celular:** botão de ícone (Ajustes, 44×44) no **topo da tela Hoje**, à direita do filtro de área (organismo *Topo · Hoje* no Penpot). Fica só no Hoje, que é a tela inicial, para não poluir as outras.
- **Desktop:** item "Ajustes" no rodapé da barra lateral, sempre visível.
- **Conteúdo:**
  - **Modo:** sistema, claro ou escuro. Vale só neste aparelho. O tema é um só (Elétrico), sem seletor (arquitetura §12.1).
  - **Áreas:** lista com a área padrão marcada, criar, editar (nome, cor, apelidos, arquivar), área padrão e arquivadas.
- **Sem filtro de área e sem barra de captura:** os Ajustes não mostram itens.
- Cada mudança vale na hora; não há botão "Salvar".
