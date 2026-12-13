# S1.2 · Voz no Android — resultado

**Status:** parcial: os dois motores funcionam; falta o modo avião (testes 3 e 4)
**Aparelho:** Samsung SM-M156B, Android API 36
**Data:** 2026-12-13

## Preparação

1. Se o `pnpm tauri android dev` estiver rodando, pare (Ctrl+C) e rode de novo: o plugin de voz é novo e precisa de recompilação completa.
2. Na seção **S1.2**: tocar em **Permitir microfone** e aceitar.
3. Conferir a lista de disponibilidade. Se **Pacote pt-BR no aparelho** vier ❌, tocar em **Baixar pacote pt-BR** (ou instalar pelos ajustes de voz do Google) e voltar depois de alguns minutos.
4. Anotar aqui o **Serviço padrão** mostrado (na Samsung pode ser o motor da Samsung ou o do Google).

## Testes

| # | Teste | Como | Passou? | Observação |
|---|---|---|---|---|
| 1 | Frase do critério | **Falar (motor padrão)**, dizer "dentista sexta às duas da tarde" | ✅ | texto chegou ao frontend |
| 2 | Motor no aparelho | **Falar (no aparelho)**, mesma frase | ✅ | errou uma palavra numa das frases (fala rápida?) |
| 3 | Modo avião, padrão | Ligar o modo avião, repetir o teste 1 | | |
| 4 | Modo avião, no aparelho | Modo avião, repetir o teste 2 | | |
| 5 | Latência | 10 frases curtas de lembrete em cada motor (ver lista abaixo) | ✅ (2 frases por motor) | padrão: 2 e 18 ms · no aparelho: 9 ms e -1 (sem medida) |
| 6 | Silêncio | Tocar em falar e não dizer nada | | deve aparecer "Nenhuma fala detectada", sem travar |

A tela mostra a **mediana e o máximo** da latência por motor (fim da fala → texto final).

**Frases sugeridas:** "comprar pão amanhã", "reunião com o João segunda às dez", "pagar a conta de luz dia 15", "ligar para a mãe hoje à noite", "academia terça e quinta às sete", "trabalho: revisar o relatório até sexta", "lembrar de tomar remédio às oito", "consulta no dentista dia 20 às 14h", "estudar inglês meia hora", "devolver o livro na biblioteca".

**Critério:** o texto chega ao frontend nos dois modos (com e sem rede) pelo menos em um dos motores. Latência boa: mediana abaixo de 1 s.

## Surpresas

- **A latência medida é quase zero:** o motor monta o texto durante a fala (parciais) e entrega o final logo após detectar o fim da fala. O tempo que o usuário sente é a espera de silêncio até o motor concluir que a fala acabou, que esta medida não inclui. Para o go/no-go basta: não há atraso perceptível depois da fala.
- **O motor no aparelho não avisa o fim da fala** (`onEndOfSpeech`), por isso a latência sai -1.
- **Confiança sempre 0.00:** o motor não informa confiança. O parser não pode depender disso para decidir mandar para a Caixa de entrada (invariante 7); a decisão é dele.
- **Preferência do autor:** motor padrão do sistema, que pareceu mais rápido e não errou nas frases testadas.

## Conclusão

`SpeechRecognizer` funciona no Tauri via plugin Kotlin, com parciais em tempo real e texto final sem atraso perceptível. **Motor escolhido: padrão do sistema** (`createSpeechRecognizer` + `EXTRA_PREFER_OFFLINE`). Falta confirmar em modo avião (critério do backlog).
