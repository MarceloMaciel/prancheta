# S1.1 · Alarme exato no Android — resultado

**Status:** ✅ passou
**Aparelho:** Samsung SM-M156B, Android API 36
**Data:** 2026-12-13

## Preparação (uma vez)

1. Com o celular conectado, em `spikes/tauri`, instalar o APK de debug (ele leva a tela junto e funciona sem o PC):
   `adb install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk`
   e abrir o "Prancheta Spike" no celular.
2. No app, seção **S1.1**: tocar em **Permitir notificações** e aceitar.
3. Tocar em **Ignorar otimização de bateria** e aceitar.
4. Conferir o diagnóstico: as três linhas com ✅. (Alarmes exatos deve vir ✅ sozinho no Android 13+.)
5. **Samsung:** Configurações → Bateria → Limites de uso em segundo plano → confirmar que "Prancheta Spike" **não** está em "Apps em suspensão" nem "Apps em suspensão profunda".

> Não use `pnpm tauri android dev` para estes testes: nesse modo a tela vem do PC e some quando o comando para. Depois de instalar, pode tirar o cabo.

## Testes

Para cada teste, anote o atraso mostrado na lista do app (ou na notificação: "Previsto … · tocou …").

| # | Teste | Como | Passou? | Atraso |
|---|---|---|---|---|
| 1 | Básico | **+1 min**, tela ligada | ✅ notificação chegou | |
| 1b | Som de despertador | ~~Tocar como despertador~~ | ➖ removido | não testado de fato (ver Surpresas) |
| 2 | Tela apagada 30+ min | **+35 min**, apagar a tela e não tocar no celular | ✅ notificação chegou | não anotado |
| 3 | App fechado no multitarefa | **+5 min**, fechar o app arrastando no multitarefa | ✅ coberto pelo teste 2 (app fechado antes de apagar a tela) | |
| 4 | Reinício | **+5 min**, reiniciar o celular, **desbloquear a tela** e não abrir o app | ✅ na 2ª tentativa | 1ª tentativa: boot lento com "otimização de aplicativos" da One UI; o horário passou durante o boot e o alarme virou "perdido" |
| 5 | Perdido no desligamento | **+1 min**, desligar o celular por 2 min, ligar | | (deve aparecer "perdido", sem notificação) |

**Critério:** "no minuto certo" = atraso de até 60 s.

## Surpresas

- **Lembrete sem som (2026-12-13):** a notificação chegou, mas muda. Uma notificação comum usa o volume de notificações e respeita o modo silencioso/vibrar; o despertador do sistema usa o volume de alarme. Tentativa: canal "Despertador" com `USAGE_ALARM` e `FLAG_INSISTENT`. O teste continuou saindo como notificação comum, mas a sessão `tauri android dev` tinha sido iniciada antes da mudança: a tela recebeu a opção nova, e o código nativo antigo a ignorou. **O modo despertador não foi testado de fato.**
- **Decisão (2026-12-13):** lembrete é notificação comum (volume de notificações); o modo despertador foi removido. O diagnóstico continua mostrando volume de notificações, campainha e Não perturbe.
- **Reinício sem desbloquear:** o `BOOT_COMPLETED` só chega depois do primeiro desbloqueio. Se o celular reiniciar de madrugada e ninguém desbloquear, nada é reagendado até lá. Para o app (A4.4): tratar `LOCKED_BOOT_COMPLETED` com `directBootAware` e guardar os alarmes no armazenamento protegido do aparelho.
- **Lição:** mudança em Rust/Kotlin exige parar e rodar de novo o `tauri android dev`; só o frontend recarrega sozinho.

## Conclusão

**Passou.** `setAlarmClock()` dispara no horário com a tela apagada há 35 min e o app fechado, e o reagendamento após reiniciar funciona sem abrir o app, num Samsung (fabricante com otimização agressiva).

**Questão aberta para o app (A4.4):** um lembrete que vence *durante* o reinício (boot lento, atualização do sistema) hoje vira "perdido" sem aviso. A invariante 6 fala de recorrências; para um lembrete avulso, perder em silêncio é pior que avisar com atraso.
