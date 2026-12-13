---
name: implementar-historia
description: Implementar uma história ou tarefa do backlog da Prancheta, de ponta a ponta, com testes. Use quando o usuário pedir para implementar um item do backlog (ex.: "implementa T2.5"), continuar a próxima tarefa da sprint ou executar um item de spike.
---

# Implementar história — Prancheta

## 1. Entender

1. Encontre o item em `docs/backlog.md` (pelo código, como `T2.5`, ou pelo nome). Se não for informado, pegue o primeiro `[ ]` da sprint atual, na ordem planejada.
2. Leia as seções relevantes de `docs/arquitetura.md`. Elas são vinculantes.
3. Leia o código existente da área antes de escrever qualquer coisa. Siga os padrões que já existem.
4. Se o critério de aceite for ambíguo, ou a história conflitar com a arquitetura, **pergunte antes de codificar**.
5. Marque o item como `[~]` no backlog.

## 2. Implementar

- **Domínio primeiro, em TS puro e com testes:** regras em `packages/dominio`, `packages/parser` e `packages/sync`, testadas com Vitest antes de ligar na interface.
- **Spikes** (itens `S1.x`) ficam em `spikes/<nome>/`. São código descartável: o objetivo é responder a pergunta do critério de aceite, não ter código bonito. Termine com um `RESULTADO.md` contendo passou/falhou, medições, aparelho usado e surpresas.
- Faça o mínimo que cumpre o critério de aceite. Funcionalidades extras viram sugestão no fim, não código.

### Invariantes da Prancheta (nunca violar)

1. **Toda alteração de dados passa pela camada que gera operação com HLC.** Nenhum `UPDATE` direto no SQLite fora dela.
2. **Apagar é lógico** (`apagadoEm`), nunca `DELETE`.
3. **IDs são UUIDv7** gerados no aparelho.
4. **Um aparelho nunca escreve nem apaga arquivos de outro aparelho** no destino de sync.
5. **Segredos** (tokens, chaves, URLs iCal) só no keystore do sistema, nunca em SQLite, arquivo ou log.
6. **Nada de rede** além dos destinos permitidos (provedores configurados, URLs iCal, aparelho pareado). Nenhuma telemetria.
7. **Recorrências perdidas não acumulam.** Atraso nunca usa vermelho.
8. **A captura nunca falha:** se o parser não entender, o texto vai para a Caixa de entrada.
9. **Alarmes são recalculados de forma idempotente** a partir do banco.

## 3. Verificar

- Rode os testes, o lint e o typecheck dos pacotes afetados e mostre o resultado real. Se algo falhar, diga.
- Para o que depende do Android (alarme, voz, permissões), **não declare como verificado** sem teste no aparelho. Escreva um roteiro curto de teste manual para o usuário executar.
- Não suba servidores de longa duração. Passe o comando para o usuário rodar.

## 4. Fechar

1. Marque `[x]` no backlog somente se todos os critérios de aceite foram verificados. Senão, deixe `[~]` e liste o que falta.
2. Se uma decisão técnica nova surgiu, proponha a entrada em `docs/arquitetura.md` §13.
3. Resuma ao usuário: o que mudou (arquivos), como foi testado, o que falta verificar manualmente e a próxima história sugerida.
4. Sugira rodar a skill `revisar-mudanca` antes do commit.
