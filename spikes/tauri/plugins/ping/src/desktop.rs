use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::*;

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<Ping<R>> {
    Ok(Ping(app.clone()))
}

/// No desktop não há código nativo: responde direto do Rust.
pub struct Ping<R: Runtime>(#[allow(dead_code)] AppHandle<R>);

impl<R: Runtime> Ping<R> {
    pub fn ping(&self, payload: PingRequest) -> crate::Result<PingResponse> {
        Ok(PingResponse {
            value: Some(format!("desktop (Rust): {}", payload.value.unwrap_or_default())),
        })
    }
}
