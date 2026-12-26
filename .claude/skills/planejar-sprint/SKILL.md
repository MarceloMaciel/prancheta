---
name: planejar-sprint
description: Planejar ou fechar uma sprint da Prancheta. Use no início de uma sprint para quebrar as histórias do backlog em tarefas técnicas ordenadas por risco, ou no fim para revisar o que foi entregue, o que ficou e o que muda no backlog. Também quando o usuário perguntar "o que faço agora?" ou pedir para repriorizar.
---

# Planejar sprint — Prancheta

Leia `docs/backlog.md` e `docs/arquitetura.md` antes de tudo. Se o argumento não disser a sprint, use a primeira com itens `[ ]` ou `[~]`.

## Início de sprint

1. **Confira a sprint anterior:** itens não terminados voltam para esta sprint ou para o pós-MVP. Pergunte ao usuário qual dos dois, se não for óbvio.
   Leia também **Pendências do autor**, no topo do backlog: lembre o usuário das que vencem nesta sprint e acrescente as decisões importantes que ficarem em aberto.
2. **Para cada história**, escreva logo abaixo dela no backlog, indentado:
   - Tarefas técnicas pequenas (cabem em meio dia ou menos), como `- [ ] criar tabela ocorrencia + migração`
   - Pacote ou camada afetada (`packages/sync`, `apps/app`, `plugins/android-alarmes`…)
   - Riscos ou dúvidas abertas
3. **Ordene por risco:** o que pode invalidar a sprint vem primeiro (código nativo Android, sync, permissões). Interface de usuário e polimento vêm por último.
4. **Verifique a capacidade:** dev solo, 1 semana, uns 5 dias úteis com agentes. Se não couber, proponha o corte explicitamente ("sugiro cortar T2.10 para o pós-MVP porque…") e espere a decisão do usuário.
5. **Verifique o design:** as telas desta sprint já existem no Penpot? Se não, sinalize. As telas da próxima sprint devem ser desenhadas durante esta (skill `penpot-prancheta`).
6. **Resuma ao usuário:** objetivo da sprint, ordem de ataque, cortes propostos e a primeira história a implementar.

## Fim de sprint

1. Marque o status real de cada item (`[x]`, `[-]`, `[ ]`). Não marque como feito o que não tem critério de aceite verificado.
2. Escreva no topo da sprint um bloco `**Retro:**` com 3 linhas: o que funcionou, o que travou e o que muda na próxima.
3. Se alguma decisão técnica foi tomada ou mudou durante a sprint, atualize `docs/arquitetura.md` e o §13 (registro de decisões).
4. Na sprint 1, registre explicitamente a decisão **go/no-go** do spike (Tauri ou Flutter).

## Regras

- Não invente histórias novas sem perguntar. Proponha, e o usuário decide.
- Mantenha as histórias no formato "Como usuário, quero…, para…" com critérios de aceite verificáveis.
- O backlog em Markdown é a fonte da verdade. Não crie outro sistema de tarefas.
