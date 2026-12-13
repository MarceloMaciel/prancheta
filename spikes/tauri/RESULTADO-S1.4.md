# S1.4 · SQLite no Tauri — resultado

**Status:** ✅ desktop (Windows) e Android, v1 e v2
**Data:** 2026-12-13

## O que foi montado

- `tauri-plugin-sql` 2.7 (feature `sqlite`, sqlx 0.9 por baixo) + `@tauri-apps/plugin-sql` no frontend.
- Migrações no Rust (`src-tauri/src/banco.rs`): **v1** cria `nota (id, texto, criado_em, apagado_em)`; **v2** adiciona `feita`. Rodam no `Database.load`.
- `SPIKE_SQL_V1=1` na compilação deixa só a v1 (para criar dados antes da migração).
- Seção **S1.4** na tela: CRUD (adicionar, editar, marcar feita, apagar lógico), carga de 100 inserções com tempo, teste de transação.
- O arquivo fica em `app_config_dir()/spike.db` (código do plugin, `wrapper.rs`). A tela mostra o caminho real (`PRAGMA database_list`).

## Desktop (Windows)

Em `spikes/tauri`, primeiro só com a v1:

```powershell
$env:SPIKE_SQL_V1 = "1"; pnpm tauri dev
```

| # | Teste | Como | Passou? | Observação |
|---|---|---|---|---|
| D1 | Abrir v1 | Seção **S1.4** | ✅ | Migrações: só `v1 cria_nota`; coluna `feita` ❌; anotar o caminho do arquivo e o journal |
| D2 | Criar | Adicionar 3 notas | ✅ | |
| D3 | Editar | **Editar** numa nota → mudar o texto → **Salvar edição** | ✅ | |
| D4 | Apagar | **Apagar** numa nota | ✅ | some da lista (fica no banco com `apagado_em`) |
| D5 | Migração v2 | Fechar o app; `Remove-Item Env:SPIKE_SQL_V1; pnpm tauri dev` | ✅ | `v1, v2`; coluna `feita` ✅; as 2 notas continuam lá |
| D6 | Update v2 | Marcar uma nota como feita, fechar e abrir | ✅ | continua marcada |
| D7 | Carga | **Inserir 100 (medir)** | ✅ | tempo não anotado |
| D8 | Transação | **Testar transação** | ✅ | ROLLBACK funcionou (ver "Pergunta aberta") |

## Android

Primeiro com a v1 (o Rust é compilado na máquina, então a variável vale para o APK):

```powershell
$env:SPIKE_SQL_V1 = "1"; pnpm tauri android dev
```

Repetir D1–D4, depois parar, `Remove-Item Env:SPIKE_SQL_V1` e `pnpm tauri android dev` de novo para D5–D8.

| # | Teste | Passou? | Observação |
|---|---|---|---|
| A1–A4 | v1 + CRUD | ✅ | caminho esperado: `/data/user/0/dev.prancheta.spike/...` |
| A5 | Migração v2 com dados | ✅ | |
| A6 | Persistência | ✅ | fechar pelo multitarefa e abrir de novo |
| A7 | Carga | ✅ | tempo não anotado |
| A8 | Transação | ✅ | |

## Pergunta aberta: plugin SQL ou `rusqlite` próprio?

O plugin abre um **pool** do sqlx (várias conexões). Cada `execute` do frontend pode cair numa conexão diferente, então `BEGIN` / `INSERT` / `ROLLBACK` em chamadas separadas provavelmente não forma uma transação. O botão **Testar transação** mostra:

1. a transação em três chamadas separadas;
2. a mesma coisa num `execute` único com vários comandos.

A camada de operações (invariante 1) precisa gravar a linha e a operação com HLC **atomicamente**. Se (1) falhar, as opções são:

- comandos Rust próprios sobre o pool do plugin (`DbInstances`), com transação do sqlx dentro de um comando só; ou
- `rusqlite` com uma conexão única, sem o plugin.

**Resultado (2026-12-13):** no teste manual, a transação em chamadas separadas funcionou nos dois. Isso não prova que é confiável: com chamadas em sequência e nada mais acontecendo, o pool devolve a mesma conexão ociosa. Com a tela lendo o banco ao mesmo tempo (o que o app fará o tempo todo), o `BEGIN` e o `ROLLBACK` podem cair em conexões diferentes.

**Decisão (aprovada e registrada em arquitetura §13, 2026-12-13):** manter o `tauri-plugin-sql` (migrações e leituras funcionaram sem atrito nos dois sistemas) e **não** abrir transação pelo frontend. A camada de operações grava a linha e a operação com HLC por um comando Rust próprio, `executar_lote([{sql, args}])`, que roda tudo numa transação do sqlx sobre o pool do plugin. A lógica continua em TS (`packages/sync`); o Rust só garante a atomicidade. `rusqlite` fica descartado por ora (uma dependência e uma ponte a mais sem ganho medido).

## Aparelho

Samsung SM-M156B, Android API 36.

## Surpresas

- **App mais velho que o banco não abre o banco.** Um build com só a v1 abrindo um banco já na v2 falha no `Database.load` com `migration 2 was previously applied but missing in the resolved migrations`, e nada mais do SQLite funciona. Aconteceu no Android, por causa de `SPIKE_SQL_V1="2"` no terminal (o spike tratava qualquer valor como "só v1"; corrigido para só `"1"`). No app de verdade isso acontece se o usuário instalar uma versão mais antiga do APK: o app precisa mostrar uma mensagem clara (ou recusar o downgrade), nunca ficar mudo. A tela do spike agora mostra o erro quando os botões são usados com o banco fechado.
- Migração v1 → v2 com dados existentes funcionou de primeira nos dois sistemas.
- Tempos da carga de 100 inserções não foram anotados.
