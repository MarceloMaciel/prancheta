# Ambiente de desenvolvimento

Como preparar uma máquina Windows para compilar a Prancheta no desktop e no Android. É feito uma vez só por máquina. A CI (F1.2/F2.0) tem o próprio ambiente e não depende deste guia.

> Por que não Docker: a build de Windows precisa de Windows, e o spike depende de instalar e depurar no celular pela USB, algo frágil dentro de um contêiner. A reprodutibilidade fica na CI.

## O que é gerado

| Plataforma | Saída | Onde |
|---|---|---|
| Windows | `.exe` do app (roda sem instalar) | `src-tauri/target/release/` |
| Windows | instalador `.exe` (NSIS) ou `.msi` | `src-tauri/target/release/bundle/` |
| Android | `.apk` / `.aab` | `src-tauri/gen/android/app/build/outputs/` |
| Linux | AppImage (só na CI) | — |

No Windows o app usa o **WebView2**, que já vem no Windows 11.

## 1. Ferramentas de build C++ (MSVC)

O Rust no Windows usa o linker da Microsoft.

```powershell
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

## 2. Rust

```powershell
winget install Rustlang.Rustup
```

Reabra o terminal e adicione os alvos Android:

```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

## 3. Android Studio, SDK e NDK

Instale o [Android Studio](https://developer.android.com/studio). Em **SDK Manager**, confira:

- **SDK Platforms:** a versão mais recente do Android
- **SDK Tools:** Android SDK Build-Tools, NDK (Side by side), Android SDK Command-line Tools, Android SDK Platform-Tools

O SDK fica em `%LOCALAPPDATA%\Android\Sdk`. O Java usado é o JBR que vem com o Android Studio.

## 4. Variáveis de ambiente

Confira a versão do NDK instalada (nome da pasta em `%LOCALAPPDATA%\Android\Sdk\ndk\`) e ajuste a terceira linha se for outra:

```powershell
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
[Environment]::SetEnvironmentVariable("NDK_HOME", "$env:LOCALAPPDATA\Android\Sdk\ndk\28.2.13676358", "User")
```

Coloque o `adb` no PATH:

```powershell
$p = [Environment]::GetEnvironmentVariable("Path", "User"); [Environment]::SetEnvironmentVariable("Path", "$p;$env:LOCALAPPDATA\Android\Sdk\platform-tools", "User")
```

**Feche e reabra** o terminal, o editor e o app do Claude para as variáveis valerem.

> **Armadilha:** não use `%ANDROID_HOME%\platform-tools` no PATH **do sistema**. O Windows monta o PATH do sistema antes de carregar as variáveis de usuário, então `%ANDROID_HOME%` fica sem expandir e o `adb` não é encontrado. Use o caminho por extenso no PATH **do usuário**, como no comando acima.

## 5. Node e pnpm

Node 24+ e pnpm. A CLI do Tauri entra como dependência do projeto (`@tauri-apps/cli`); não precisa instalar global.

## 6. Celular Android

1. **Opções do desenvolvedor:** Configurações → Sobre o telefone → tocar 7 vezes em "Número da versão".
2. Ligar **Depuração USB** e conectar o cabo; aceitar a chave RSA no celular.
3. **Pacote offline de voz pt-BR** (para S1.2): nas configurações de reconhecimento de voz do Google, baixar Português (Brasil) para uso offline. O caminho muda por fabricante.
4. Anotar marca, modelo e versão do Android no backlog (S1.1).

## 7. Conferir

```powershell
rustc --version; cargo --version; rustup target list --installed
```

```powershell
java -version; adb version; echo $env:ANDROID_HOME $env:NDK_HOME
```

```powershell
adb devices
```

O último deve listar o celular como `device` (não `unauthorized`).

## 8. Instaladores pelo GitHub (F2.0)

O workflow **Instaladores** (`.github/workflows/instaladores.yml`) gera o APK (arm64), o instalador Windows e o AppImage. Ele só roda à mão: no GitHub, **Actions → Instaladores → Run workflow**. Os três arquivos ficam anexados à execução por 14 dias.

**Uma vez só:** o APK é assinado com a chave de debug desta máquina, guardada como segredo do GitHub. Por ser a mesma chave do `tauri android dev`, o APK instala por cima sem apagar os dados.

Copie a chave em base64 para a área de transferência:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.android\debug.keystore")) | Set-Clipboard
```

No GitHub: **Settings → Secrets and variables → Actions → New repository secret**, com o nome `ANDROID_DEBUG_KEYSTORE_BASE64` e o valor colado. A chave nunca vai para o repositório.

Ao mudar o `compileSdk` ou o NDK, atualize também as versões no início do job `android`.

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `linker 'link.exe' not found` | Faltam as Build Tools C++ (passo 1) |
| `NDK_HOME` / `ANDROID_HOME` não definido | Terminal aberto antes do passo 4; reabra |
| `adb devices` mostra `unauthorized` | Aceitar a chave RSA no celular; trocar o modo USB para transferência de arquivos |
| APK recusado com `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | O app instalado foi assinado com outra chave. **Não desinstale sem pensar: isso apaga os dados do app.** Confira se o segredo é a chave de debug desta máquina (passo 8) |
| Build Android falha procurando o Java | `JAVA_HOME` apontando para outro JDK |
