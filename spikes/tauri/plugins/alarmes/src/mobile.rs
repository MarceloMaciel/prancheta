use serde::{de::DeserializeOwned, Serialize};
use serde_json::Value;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

const PLUGIN_IDENTIFIER: &str = "dev.prancheta.spike.alarmes";

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<Alarmes<R>> {
    let handle = api.register_android_plugin(PLUGIN_IDENTIFIER, "AlarmesPlugin")?;
    Ok(Alarmes(handle))
}

pub struct Alarmes<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Alarmes<R> {
    pub fn chamar<P: Serialize>(&self, comando: &str, payload: P) -> crate::Result<Value> {
        self.0.run_mobile_plugin(comando, payload).map_err(Into::into)
    }
}
