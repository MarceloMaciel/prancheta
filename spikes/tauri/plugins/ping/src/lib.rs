//! Plugin de "ping": prova que o frontend chama código nativo (Kotlin no Android).
//! Serve de molde para os plugins do spike (alarmes, voz, google-auth).

use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

mod commands;
mod error;
mod models;

#[cfg(not(target_os = "android"))]
mod desktop;
#[cfg(target_os = "android")]
mod mobile;

#[cfg(not(target_os = "android"))]
use desktop::Ping;
#[cfg(target_os = "android")]
use mobile::Ping;

pub use error::{Error, Result};
pub use models::*;

pub trait PingExt<R: Runtime> {
    fn ping(&self) -> &Ping<R>;
}

impl<R: Runtime, T: Manager<R>> PingExt<R> for T {
    fn ping(&self) -> &Ping<R> {
        self.state::<Ping<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ping")
        .invoke_handler(tauri::generate_handler![commands::ping])
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            let ping = mobile::init(app, api)?;
            #[cfg(not(target_os = "android"))]
            let ping = desktop::init(app, api)?;
            app.manage(ping);
            Ok(())
        })
        .build()
}
