//! Spike S1.3 (desktop/Windows): OAuth 2 + PKCE com o navegador do sistema e redirect loopback
//! em 127.0.0.1, refresh token no Gerenciador de Credenciais do Windows, e teste no Drive
//! (escopo `drive.file`: o app só enxerga o que ele mesmo criou).
//!
//! Invariante 4: tokens nunca vão para log, arquivo ou mensagem de erro.
//! Invariante 5: só fala com accounts.google.com, oauth2.googleapis.com e www.googleapis.com.

use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::Once;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

const ESCOPO: &str = "https://www.googleapis.com/auth/drive.file";
const URL_AUTORIZACAO: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const URL_TOKEN: &str = "https://oauth2.googleapis.com/token";
const URL_REVOGAR: &str = "https://oauth2.googleapis.com/revoke";
const URL_DRIVE: &str = "https://www.googleapis.com/drive/v3/files";
const URL_UPLOAD: &str = "https://www.googleapis.com/upload/drive/v3/files";
const SERVICO_KEYSTORE: &str = "dev.prancheta.spike";
const CONTA_KEYSTORE: &str = "google-drive";
const NOME_PASTA: &str = "Prancheta (spike)";
const NOME_ARQUIVO: &str = "teste-s1.3.txt";
const TEMPO_LOGIN: Duration = Duration::from_secs(300);

// ---------- credenciais do cliente OAuth ----------

#[derive(Deserialize)]
struct ArquivoCredenciais {
    installed: Credenciais,
}

/// O `client_secret` de um cliente "App para computador" não é confidencial (o Google o trata como
/// público em apps instalados). No spike fica num JSON fora do repositório.
#[derive(Deserialize)]
struct Credenciais {
    client_id: String,
    client_secret: String,
}

fn caminho_credenciais() -> PathBuf {
    let casa = std::env::var("USERPROFILE").unwrap_or_default();
    PathBuf::from(casa).join(".prancheta-spike").join("google-oauth-desktop.json")
}

fn credenciais() -> Result<Credenciais, String> {
    let caminho = caminho_credenciais();
    let texto = std::fs::read_to_string(&caminho)
        .map_err(|_| format!("Credenciais não encontradas em {}", caminho.display()))?;
    serde_json::from_str::<ArquivoCredenciais>(&texto)
        .map(|a| a.installed)
        .map_err(|_| "Arquivo de credenciais em formato inesperado".to_string())
}

// ---------- keystore ----------

#[derive(Serialize, Deserialize)]
struct TokenGuardado {
    refresh_token: String,
    /// Quando o refresh token foi obtido (ms desde a época), para acompanhar a expiração de 7 dias
    /// do modo "Teste".
    obtido_em: u64,
}

fn iniciar_keystore() {
    static INICIO: Once = Once::new();
    INICIO.call_once(|| {
        if let Ok(store) = windows_native_keyring_store::Store::new() {
            keyring_core::set_default_store(store);
        }
    });
}

fn entrada() -> Result<keyring_core::Entry, String> {
    iniciar_keystore();
    keyring_core::Entry::new(SERVICO_KEYSTORE, CONTA_KEYSTORE).map_err(|e| format!("Keystore indisponível: {e}"))
}

fn guardar_token(t: &TokenGuardado) -> Result<(), String> {
    let json = serde_json::to_string(t).map_err(|_| "Falha ao serializar o token".to_string())?;
    entrada()?
        .set_password(&json)
        .map_err(|e| format!("Falha ao gravar no keystore: {e}"))
}

fn ler_token() -> Result<Option<TokenGuardado>, String> {
    match entrada()?.get_password() {
        Ok(json) => Ok(serde_json::from_str(&json).ok()),
        Err(keyring_core::Error::NoEntry) => Ok(None),
        Err(e) => Err(format!("Falha ao ler do keystore: {e}")),
    }
}

fn apagar_token() -> Result<(), String> {
    match entrada()?.delete_credential() {
        Ok(()) | Err(keyring_core::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Falha ao apagar do keystore: {e}")),
    }
}

// ---------- utilitários ----------

fn agora_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn aleatorio_base64(bytes: usize) -> Result<String, String> {
    let mut buf = vec![0u8; bytes];
    getrandom::fill(&mut buf).map_err(|_| "Falha ao gerar números aleatórios".to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(buf))
}

fn abrir_navegador(url: &str) -> Result<(), String> {
    // rundll32 evita o cmd.exe, que interpretaria os "&" da URL.
    std::process::Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", url])
        .spawn()
        .map(|_| ())
        .map_err(|_| "Não consegui abrir o navegador".to_string())
}

fn cliente_http() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|_| "Falha ao criar o cliente HTTP".to_string())
}

/// Converte uma resposta de erro do Google em mensagem curta, sem repetir o corpo inteiro.
async fn checar(resposta: reqwest::Response, contexto: &str) -> Result<reqwest::Response, String> {
    if resposta.status().is_success() {
        return Ok(resposta);
    }
    let status = resposta.status();
    let corpo: serde_json::Value = resposta.json().await.unwrap_or_default();
    let msg = corpo["error"]["message"]
        .as_str()
        .or_else(|| corpo["error_description"].as_str())
        .or_else(|| corpo["error"].as_str())
        .unwrap_or("sem detalhes");
    Err(format!("{contexto}: HTTP {status}: {msg}"))
}

// ---------- loopback ----------

/// Espera o navegador voltar para http://127.0.0.1:<porta>/?code=…&state=… e devolve o `code`.
fn esperar_codigo(listener: TcpListener, estado_esperado: &str) -> Result<String, String> {
    listener
        .set_nonblocking(true)
        .map_err(|_| "Falha no servidor local".to_string())?;
    let limite = Instant::now() + TEMPO_LOGIN;
    loop {
        match listener.accept() {
            Ok((conexao, _)) => {
                if let Some(resultado) = tratar_conexao(conexao, estado_esperado) {
                    return resultado;
                }
            }
            Err(e) if e.kind() == ErrorKind::WouldBlock => {
                if Instant::now() > limite {
                    return Err("Tempo esgotado esperando o login no navegador".to_string());
                }
                std::thread::sleep(Duration::from_millis(100));
            }
            Err(_) => return Err("Falha no servidor local".to_string()),
        }
    }
}

/// `None` quando a requisição não é a volta do OAuth (ex.: /favicon.ico) e é preciso continuar esperando.
fn tratar_conexao(mut conexao: TcpStream, estado_esperado: &str) -> Option<Result<String, String>> {
    let _ = conexao.set_nonblocking(false);
    let _ = conexao.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buf = [0u8; 8192];
    let n = conexao.read(&mut buf).ok()?;
    let requisicao = String::from_utf8_lossy(&buf[..n]);
    let caminho = requisicao.lines().next()?.split_whitespace().nth(1)?.to_string();
    let url = url::Url::parse(&format!("http://127.0.0.1{caminho}")).ok()?;
    let parametro = |nome: &str| url.query_pairs().find(|(k, _)| k == nome).map(|(_, v)| v.into_owned());

    let (code, erro) = (parametro("code"), parametro("error"));
    if code.is_none() && erro.is_none() {
        let _ = conexao.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        return None;
    }

    let resultado = if let Some(erro) = erro {
        Err(format!("O Google recusou o acesso: {erro}"))
    } else if parametro("state").as_deref() != Some(estado_esperado) {
        Err("Resposta do login não confere (state diferente)".to_string())
    } else {
        Ok(code.unwrap_or_default())
    };

    let pagina = match &resultado {
        Ok(_) => "Pronto! Pode fechar esta aba e voltar para a Prancheta.",
        Err(_) => "Não deu certo. Volte para a Prancheta para ver o motivo.",
    };
    let html = format!(
        "<!doctype html><meta charset=\"utf-8\"><title>Prancheta</title>\
         <p style=\"font-family:system-ui;font-size:1.25rem;margin:3rem\">{pagina}</p>"
    );
    let resposta = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{html}",
        html.len()
    );
    let _ = conexao.write_all(resposta.as_bytes());
    Some(resultado)
}

// ---------- tokens ----------

#[derive(Deserialize)]
struct RespostaToken {
    access_token: String,
    refresh_token: Option<String>,
}

async fn trocar_codigo(cred: &Credenciais, codigo: &str, verificador: &str, redirect: &str) -> Result<RespostaToken, String> {
    let resposta = cliente_http()?
        .post(URL_TOKEN)
        .form(&[
            ("client_id", cred.client_id.as_str()),
            ("client_secret", cred.client_secret.as_str()),
            ("code", codigo),
            ("code_verifier", verificador),
            ("redirect_uri", redirect),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await
        .map_err(|_| "Sem conexão com o Google".to_string())?;
    checar(resposta, "Troca do código").await?
        .json()
        .await
        .map_err(|_| "Resposta de token inesperada".to_string())
}

async fn access_token() -> Result<String, String> {
    let cred = credenciais()?;
    let guardado = ler_token()?.ok_or("Não conectado ao Google. Toque em Entrar.")?;
    let resposta = cliente_http()?
        .post(URL_TOKEN)
        .form(&[
            ("client_id", cred.client_id.as_str()),
            ("client_secret", cred.client_secret.as_str()),
            ("refresh_token", guardado.refresh_token.as_str()),
            ("grant_type", "refresh_token"),
        ])
        .send()
        .await
        .map_err(|_| "Sem conexão com o Google".to_string())?;
    let token: RespostaToken = checar(resposta, "Renovação do token (refresh token expirado ou revogado?)")
        .await?
        .json()
        .await
        .map_err(|_| "Resposta de token inesperada".to_string())?;
    Ok(token.access_token)
}

// ---------- comandos ----------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EstadoGoogle {
    credenciais: bool,
    conectado: bool,
    obtido_em: Option<u64>,
}

#[tauri::command]
pub async fn google_estado() -> Result<EstadoGoogle, String> {
    let token = ler_token()?;
    Ok(EstadoGoogle {
        credenciais: caminho_credenciais().exists(),
        conectado: token.is_some(),
        obtido_em: token.map(|t| t.obtido_em),
    })
}

#[tauri::command]
pub async fn google_entrar() -> Result<EstadoGoogle, String> {
    let cred = credenciais()?;
    let verificador = aleatorio_base64(32)?;
    let desafio = URL_SAFE_NO_PAD.encode(Sha256::digest(verificador.as_bytes()));
    let estado = aleatorio_base64(16)?;

    let listener = TcpListener::bind("127.0.0.1:0").map_err(|_| "Não consegui abrir a porta local".to_string())?;
    let porta = listener.local_addr().map_err(|_| "Falha no servidor local".to_string())?.port();
    let redirect = format!("http://127.0.0.1:{porta}");

    let mut url = url::Url::parse(URL_AUTORIZACAO).expect("URL fixa válida");
    url.query_pairs_mut()
        .append_pair("client_id", &cred.client_id)
        .append_pair("redirect_uri", &redirect)
        .append_pair("response_type", "code")
        .append_pair("scope", ESCOPO)
        .append_pair("code_challenge", &desafio)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &estado)
        // offline + consent: garante um refresh token mesmo se já houve login antes.
        .append_pair("access_type", "offline")
        .append_pair("prompt", "consent");
    abrir_navegador(url.as_str())?;

    let codigo = tauri::async_runtime::spawn_blocking(move || esperar_codigo(listener, &estado))
        .await
        .map_err(|_| "Falha esperando o login".to_string())??;

    let tokens = trocar_codigo(&cred, &codigo, &verificador, &redirect).await?;
    let refresh_token = tokens.refresh_token.ok_or("O Google não devolveu refresh token")?;
    guardar_token(&TokenGuardado { refresh_token, obtido_em: agora_ms() })?;
    google_estado().await
}

#[tauri::command]
pub async fn google_sair() -> Result<EstadoGoogle, String> {
    if let Some(t) = ler_token()? {
        // Revoga no Google; se falhar (sem rede), apaga localmente do mesmo jeito.
        if let Ok(cliente) = cliente_http() {
            let _ = cliente.post(URL_REVOGAR).form(&[("token", t.refresh_token.as_str())]).send().await;
        }
    }
    apagar_token()?;
    google_estado().await
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoDrive {
    pasta_id: String,
    arquivo_id: String,
    arquivo_novo: bool,
    gravado: String,
    lido: String,
    iguais: bool,
    ms: u64,
}

#[derive(Deserialize)]
struct ListaArquivos {
    files: Vec<ArquivoDrive>,
}

#[derive(Deserialize)]
struct ArquivoDrive {
    id: String,
}

async fn buscar(cliente: &reqwest::Client, token: &str, q: &str) -> Result<Option<String>, String> {
    let resposta = cliente
        .get(URL_DRIVE)
        .bearer_auth(token)
        .query(&[("q", q), ("fields", "files(id)"), ("spaces", "drive")])
        .send()
        .await
        .map_err(|_| "Sem conexão com o Drive".to_string())?;
    let lista: ListaArquivos = checar(resposta, "Busca no Drive")
        .await?
        .json()
        .await
        .map_err(|_| "Resposta de busca inesperada".to_string())?;
    Ok(lista.files.into_iter().next().map(|a| a.id))
}

async fn achar_ou_criar_pasta(cliente: &reqwest::Client, token: &str) -> Result<String, String> {
    let q = format!(
        "name = '{NOME_PASTA}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    );
    if let Some(id) = buscar(cliente, token, &q).await? {
        return Ok(id);
    }
    let resposta = cliente
        .post(URL_DRIVE)
        .bearer_auth(token)
        .query(&[("fields", "id")])
        .json(&serde_json::json!({ "name": NOME_PASTA, "mimeType": "application/vnd.google-apps.folder" }))
        .send()
        .await
        .map_err(|_| "Sem conexão com o Drive".to_string())?;
    let pasta: ArquivoDrive = checar(resposta, "Criação da pasta")
        .await?
        .json()
        .await
        .map_err(|_| "Resposta de criação inesperada".to_string())?;
    Ok(pasta.id)
}

#[tauri::command]
pub async fn google_drive_teste() -> Result<ResultadoDrive, String> {
    let inicio = Instant::now();
    let token = access_token().await?;
    let cliente = cliente_http()?;
    let pasta_id = achar_ou_criar_pasta(&cliente, &token).await?;
    let conteudo = format!("Prancheta spike S1.3 · gravado pelo desktop em {} (ms desde 1970)", agora_ms());

    let q = format!("name = '{NOME_ARQUIVO}' and '{pasta_id}' in parents and trashed = false");
    let existente = buscar(&cliente, &token, &q).await?;
    let arquivo_novo = existente.is_none();
    let arquivo_id = match existente {
        Some(id) => {
            let resposta = cliente
                .patch(format!("{URL_UPLOAD}/{id}"))
                .bearer_auth(&token)
                .query(&[("uploadType", "media")])
                .header("Content-Type", "text/plain; charset=UTF-8")
                .body(conteudo.clone())
                .send()
                .await
                .map_err(|_| "Sem conexão com o Drive".to_string())?;
            checar(resposta, "Atualização do arquivo").await?;
            id
        }
        None => {
            let fronteira = "prancheta-spike-fronteira";
            let metadados = serde_json::json!({ "name": NOME_ARQUIVO, "parents": [pasta_id] });
            let corpo = format!(
                "--{fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{metadados}\r\n\
                 --{fronteira}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n{conteudo}\r\n--{fronteira}--"
            );
            let resposta = cliente
                .post(URL_UPLOAD)
                .bearer_auth(&token)
                .query(&[("uploadType", "multipart"), ("fields", "id")])
                .header("Content-Type", format!("multipart/related; boundary={fronteira}"))
                .body(corpo)
                .send()
                .await
                .map_err(|_| "Sem conexão com o Drive".to_string())?;
            let arquivo: ArquivoDrive = checar(resposta, "Criação do arquivo")
                .await?
                .json()
                .await
                .map_err(|_| "Resposta de criação inesperada".to_string())?;
            arquivo.id
        }
    };

    let resposta = cliente
        .get(format!("{URL_DRIVE}/{arquivo_id}"))
        .bearer_auth(&token)
        .query(&[("alt", "media")])
        .send()
        .await
        .map_err(|_| "Sem conexão com o Drive".to_string())?;
    let lido = checar(resposta, "Leitura do arquivo")
        .await?
        .text()
        .await
        .map_err(|_| "Falha ao ler o arquivo".to_string())?;

    Ok(ResultadoDrive {
        iguais: lido == conteudo,
        pasta_id,
        arquivo_id,
        arquivo_novo,
        gravado: conteudo,
        lido,
        ms: inicio.elapsed().as_millis() as u64,
    })
}
