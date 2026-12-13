//! Spike S1.3 (Android): Authorization API do Google Play Services + Drive REST em Kotlin.
//! O access token nunca sai do código nativo. No desktop, o S1.3 está em `src-tauri/src/google.rs`.

use tauri::{
    plugin::{Builder, TauriPlugin},
    Runtime,
};

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("google-auth")
        .setup(|_app, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("dev.prancheta.spike.googleauth", "GoogleAuthPlugin")?;
            Ok(())
        })
        .build()
}
