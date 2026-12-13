# Spike Tauri (descartável)

Código para responder "Tauri aguenta?" na sprint 1. Não é a base do app: a fundação nasce em `apps/` e `packages/` (F1.1).

Preparar a máquina: [docs/ambiente.md](../../docs/ambiente.md).

## Estrutura

- `src/`: frontend TS puro (sem framework), uma seção por item do spike
- `src-tauri/`: app Rust; `gen/android/` é o projeto Android gerado pelo `tauri android init`
- `plugins/ping/`: plugin molde (Rust + Kotlin). Os plugins `alarmes`, `voz` e `google-auth` seguem o mesmo formato

## Comandos (rodar em `spikes/tauri`)

Desktop, com recarga automática:

```powershell
pnpm tauri dev
```

Android, no celular conectado por USB:

```powershell
pnpm tauri android dev
```

Gerar APK de debug (arm64) sem celular:

```powershell
pnpm tauri android build --debug --apk --target aarch64
```

Instalar o APK gerado:

```powershell
adb install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk
```

Logs do Android (plugin + WebView):

```powershell
adb logcat -s Tauri/Console:V Tauri/Plugin:V RustStdoutStderr:V AndroidRuntime:E
```
