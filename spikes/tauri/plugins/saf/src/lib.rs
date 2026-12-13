//! Spike S1.5: pasta escolhida pelo usuário no Android (Storage Access Framework).
//! Toda a lógica está em `SafPlugin.kt`; o Rust só registra o plugin nativo.
//! No desktop, os comandos respondem "not found" (lá a pasta local é acesso direto ao disco).

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("saf")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.prancheta.spike.saf", "SafPlugin")?;
            Ok(())
        })
        .build()
}
