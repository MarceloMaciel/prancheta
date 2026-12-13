use serde::{de::DeserializeOwned, Serialize};
use serde_json::Value;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<Alarmes<R>> {
    Ok(Alarmes(app.clone()))
}

/// No desktop o spike não agenda nada (arquitetura §7: desktop usa notificações com o app aberto).
pub struct Alarmes<R: Runtime>(#[allow(dead_code)] AppHandle<R>);

impl<R: Runtime> Alarmes<R> {
    pub fn chamar<P: Serialize>(&self, _comando: &str, _payload: P) -> crate::Result<Value> {
        Err(crate::Error::NaoSuportado)
    }
}
