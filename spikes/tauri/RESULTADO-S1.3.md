# S1.3 · OAuth Google Drive — resultado

**Status:** ✅ desktop e Android; falta só confirmar, em 2027-01-02, que o refresh token do projeto Pessoal não expira (S2.1)
**Data:** 2026-12-13

## Configuração (feita em 2026-12-13)

> Substituída em 2026-12-25 por um projeto do tipo Pessoal; ver "Refresh token" abaixo.

- Projeto "prancheta" no Google Cloud, tela de consentimento **Externo**, escopo `drive.file`, Google Drive API ativada, autor como usuário de teste.
- Cliente **App para computador**: JSON em `%USERPROFILE%\.prancheta-spike\google-oauth-desktop.json` (fora do repositório).
- Cliente **Android**: pacote `dev.prancheta.spike`, SHA-1 da chave de debug.

## Desktop (Windows)

Em `spikes/tauri`: `pnpm tauri dev`, seção **S1.3**.

| # | Teste | Como | Passou? | Observação |
|---|---|---|---|---|
| D1 | Login | **Entrar com Google** → escolher a conta → aceitar | ✅ | O Google avisa "app não verificado": é esperado em modo Teste (Avançado → continuar) |
| D2 | Keystore | Depois do login, abrir **Gerenciador de Credenciais do Windows** → Credenciais do Windows → procurar `dev.prancheta.spike` | ✅ | O token não deve aparecer em nenhum arquivo |
| D3 | Gravar e ler | **Gravar e ler no Drive** | ✅ | Deve dizer "✅ Lido igual ao gravado" e "Arquivo criado" |
| D4 | Pasta no Drive | Abrir drive.google.com | ✅ | Deve existir a pasta "Prancheta (spike)" com `teste-s1.3.txt` |
| D5 | Persistência | Fechar o app, abrir de novo, **Gravar e ler** sem entrar de novo | ✅ | "Arquivo atualizado", sem pedir login |
| D6 | Sair | **Sair** → **Gravar e ler** | ✅ | Deve pedir para entrar (token revogado e apagado) |

## Android

Plugin `google-auth`: Authorization API do Play Services. O Play Services guarda a autorização e entrega um access token curto a cada pedido; o app não guarda refresh token, e o token não sai do Kotlin (as chamadas ao Drive também são em Kotlin).

Antes: gravar pelo desktop pelo menos uma vez (teste D3), para o Android encontrar o arquivo. Depois, `pnpm tauri android dev` (parar e rodar de novo, porque o plugin é novo), seção **S1.3**.

| # | Teste | Como | Passou? | Observação |
|---|---|---|---|---|
| A1 | Autorizar | **Entrar com Google** → escolher a conta de teste → aceitar | ✅ | deve mostrar "✅ Autorizado (com consentimento)" |
| A2 | Mesmo arquivo do desktop | **Gravar e ler no Drive** | ✅ | deve mostrar "Pasta já existia", "Arquivo atualizado" e em **Antes** o texto "gravado pelo desktop" |
| A3 | Silencioso | Fechar e abrir o app, **Gravar e ler** sem entrar | ✅ | não deve pedir conta nem consentimento |
| A4 | Volta ao desktop | No desktop, **Gravar e ler** | ✅ | o desktop atualiza o mesmo arquivo (o texto anterior era do Android) |

**Confirmado:** com `drive.file`, os clientes desktop e Android do mesmo projeto enxergam a mesma pasta e o mesmo arquivo. O desenho do sync se mantém.

## Refresh token: do "Teste" ao projeto Pessoal

- Em "Teste", o refresh token expira em 7 dias. Data do primeiro login em Teste: **2026-12-13**. A conferência de 2026-12-20 não foi feita.
- Publicar "Em produção" exige página inicial e Política de Privacidade públicas. Como só o autor usa o app, não vale a pena agora.
- **2026-12-25:** trocado por um projeto do tipo **Pessoal** (arquitetura §9 e §13), com clientes novos para desktop e Android. Segundo o Google, esse tipo não tem a expiração de 7 dias.
  - Desktop: entrar, gravar e ler ✅
  - Android: gravar e ler ✅, sem pedir login, porque o consentimento já tinha sido dado no desktop
- **Conferir em 2027-01-02 ou depois:** gravar e ler no desktop sem novo login (a tela mostra há quantos dias o token foi obtido). Resultado: —

## Surpresas

- **Acesso bloqueado (403 access_denied) no primeiro login:** a conta usada não estava na lista de usuários de teste. Em modo Teste, só essas contas entram. Nessa tela o Google não volta para o app; o app espera até 5 min e desiste.

- **Android não precisa de keystore para o Google:** a Authorization API guarda a autorização no Play Services e devolve um access token curto a cada pedido (silencioso após o primeiro consentimento). O app não guarda refresh token.
- **Desktop:** o refresh token fica no Gerenciador de Credenciais do Windows (`keyring-core` + `windows-native-keyring-store`). O `client_secret` do cliente "App para computador" é exigido pelo Google mesmo com PKCE e não é confidencial; o app final terá de embuti-lo (registrar no §13 da arquitetura ao promover para produção).

## Conclusão

**Passou** nos dois: login, criar pasta, gravar e ler o mesmo arquivo no desktop (PKCE + loopback) e no Android (Authorization API). Fica para a sprint 2 (S2.1) confirmar que o refresh token não expira no projeto Pessoal.
