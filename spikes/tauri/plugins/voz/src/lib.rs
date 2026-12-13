//! Spike S1.2: reconhecimento de voz no Android com `SpeechRecognizer`.
//! Toda a lógica está em `VozPlugin.kt`; o Rust só registra o plugin nativo.
//! No desktop, os comandos respondem "not found" (voz no desktop é pós-MVP).

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("voz")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.prancheta.spike.voz", "VozPlugin")?;
            Ok(())
        })
        .build()
}
