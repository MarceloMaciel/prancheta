use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::*;

const PLUGIN_IDENTIFIER: &str = "dev.prancheta.spike.ping";

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<Ping<R>> {
    let handle = api.register_android_plugin(PLUGIN_IDENTIFIER, "PingPlugin")?;
    Ok(Ping(handle))
}

/// No Android a chamada vai para `PingPlugin.kt`.
pub struct Ping<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Ping<R> {
    pub fn ping(&self, payload: PingRequest) -> crate::Result<PingResponse> {
        self.0
            .run_mobile_plugin("ping", payload)
            .map_err(Into::into)
    }
}
