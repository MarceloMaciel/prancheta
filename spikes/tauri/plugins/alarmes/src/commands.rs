use serde_json::{json, Value};
use tauri::{command, AppHandle, Runtime};

use crate::{models::*, AlarmesExt, Result};

#[command]
pub(crate) async fn agendar<R: Runtime>(app: AppHandle<R>, payload: AgendarRequest) -> Result<Value> {
    app.alarmes().chamar("agendar", payload)
}

#[command]
pub(crate) async fn cancelar<R: Runtime>(app: AppHandle<R>, payload: CancelarRequest) -> Result<Value> {
    app.alarmes().chamar("cancelar", payload)
}

#[command]
pub(crate) async fn listar<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.alarmes().chamar("listar", json!({}))
}

#[command]
pub(crate) async fn diagnostico<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.alarmes().chamar("diagnostico", json!({}))
}

/// Usa o pedido de permissão embutido nos plugins Tauri (alias declarado no Kotlin).
#[command]
pub(crate) async fn pedir_notificacoes<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.alarmes()
        .chamar("requestPermissions", json!({ "permissions": ["notificacoes"] }))
}

#[command]
pub(crate) async fn abrir_ajuste_bateria<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.alarmes().chamar("abrirAjusteBateria", json!({}))
}

#[command]
pub(crate) async fn abrir_ajuste_alarmes<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.alarmes().chamar("abrirAjusteAlarmes", json!({}))
}
