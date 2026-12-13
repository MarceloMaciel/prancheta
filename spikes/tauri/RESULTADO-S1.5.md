# S1.5 · Pasta no Android (SAF) — resultado

**Status:** ✅ funciona, inclusive depois de reiniciar o aparelho. Listar pastas grandes é lento (ver Medições)
**Data:** 2026-12-13

## O que foi montado

- Plugin `saf` (`plugins/saf`), só Kotlin, com a forma do `ProvedorArmazenamento` (arquitetura §5.3): `listar`, `ler`, `escrever`, `apagar`, com caminhos relativos à pasta (`a/b/c.bin`). Mais `estado`, `escolher_pasta` e `carga`.
- `escolher_pasta`: `ACTION_OPEN_DOCUMENT_TREE` + `takePersistableUriPermission` (leitura e escrita). O URI fica em SharedPreferences. Escolher outra pasta solta a permissão da anterior (o Android limita quantas um app guarda).
- `DocumentsContract` direto, sem `DocumentFile`: uma consulta por pasta em vez de uma por filho.
- `escrever` cria as pastas intermediárias, usa `application/octet-stream` (o provedor não inventa extensão) e abre com `"wt"` (trunca).
- Bytes em base64 pela ponte do Tauri.
- `carga(n)`: grava `n` arquivos novos de 1 KB em `carga/` (somando aos que já existem) e lista a pasta, medindo os dois. Simula os logs de sync.

## Roteiro (Android)

Em `spikes/tauri`, parar o `android dev` que estiver rodando (o plugin é novo) e:

```powershell
pnpm tauri android dev
```

Seção **S1.5**.

| # | Teste | Como | Passou? | Observação |
|---|---|---|---|---|
| A1 | Escolher | **Escolher pasta** → criar/escolher uma pasta (ex.: `Documentos/Prancheta`) → **Usar esta pasta** → **Permitir** | ✅ | Estado: ✅ pasta, ✅ permissão persistente, ✅ acessível |
| A2 | Gravar e ler | **Gravar e ler** | ✅ | "✅ Lido igual ao gravado", nome gravado `teste-s1.5.bin` (sem extensão extra) |
| A3 | Sobrescrever | **Gravar e ler** de novo | ✅ | "sobrescrito", e o texto novo não tem sobra do antigo |
| A4 | Visível fora do app | Abrir o app **Meus Arquivos** na pasta escolhida | ✅ | existe `prancheta-spike/teste-s1.5.bin` |
| A5 | Listar | **Listar raiz** | ✅ | mostra `📁 prancheta-spike` |
| A6 | Apagar | **Apagar arquivo de teste**, depois de novo | ✅ | 1ª: "apagado"; 2ª: "não existia" (sem erro) |
| A7 | Reinício do app | Fechar pelo multitarefa, abrir, **Gravar e ler** | ✅ | sem pedir a pasta de novo |
| A8 | Reinício do aparelho | Reiniciar o celular, abrir o app, **Gravar e ler** | ✅ | sem pedir a pasta de novo |
| A9 | Carga 100 | **+100 arquivos** | ✅ | ver Medições |
| A10 | Carga 1000 | **+1000 arquivos** (duas vezes, para ~2100 na pasta) | ✅ | ver Medições |

## Medições

| Teste | Arquivos na pasta | Escrever (ms/arquivo) | Listar (ms) |
|---|---|---|---|
| Sessão 1: +100 | 100 | 64,9 | — |
| Sessão 1: +1000 | 1.200 | 59,5 | 2.559 |
| Depois de reiniciar: raiz | poucos | — | 21 e 79 |
| Depois de reiniciar: +100 | 1.300 | 125,6 | 6.039 |
| Depois de reiniciar: +1000 | 2.300 | 59,1 | 5.645 |

Arquivos de 1 KB, criados um a um (`createDocument` + escrita), medidos no Kotlin, sem a ponte do Tauri.

**Leitura dos números:**

- **Escrever:** ~60 ms por arquivo novo (125 ms logo depois de reiniciar, com o aparelho ainda ocupado). Para o sync, que grava poucos arquivos por rodada, é aceitável.
- **Listar:** ~2–2,5 ms por arquivo, e cresce com a pasta: 2,5 s com 1.200 arquivos e 5–6 s com 2.300. Isso é o gargalo.
- Pior que listar a pasta: o plugin acha um arquivo pelo caminho **listando cada pasta do caminho**. Ler `logs/<aparelho>/000123.bin` numa pasta com 2.000 arquivos custa uma listagem inteira.

## Consequências para o sync (decididas e registradas em arquitetura §5.1 e §13, 2026-12-13)

1. **Poucos arquivos por pasta.** Um arquivo de log por rodada de sync (com várias operações), não um por operação. A compactação com snapshot (R7.1) mantém cada `logs/<aparelho>/` abaixo de ~200 arquivos.
2. **Não listar a cada rodada.** Guardar no banco o último `seq` lido de cada aparelho e abrir direto o próximo (`<seq+1>.bin`); listar só a pasta `logs/` (uma entrada por aparelho) para descobrir aparelhos novos.
3. **Cache de ID de documento** por caminho nos provedores SAF e Drive (o ID não muda enquanto o arquivo existe), para não listar a pasta só para achar um arquivo.

## Aparelho

Samsung SM-M156B, Android API 36.

## Surpresas

- A permissão da pasta sobreviveu ao reinício do aparelho sem pedir nada.
- Depois de reiniciar, o SQLite da S1.4 falhou com `migration 2 was previously applied but missing in the resolved migrations`. Não foi o SAF: o build tinha sido compilado com `SPIKE_SQL_V1="2"` no terminal, e o spike tratava qualquer valor como "só v1". Corrigido (só `"1"` tira a v2) e anotado no RESULTADO-S1.4.
