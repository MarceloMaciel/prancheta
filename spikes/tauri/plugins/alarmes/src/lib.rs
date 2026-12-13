//! Spike S1.1: alarmes exatos no Android com `AlarmManager.setAlarmClock()`.
//! O Rust só repassa as chamadas para `AlarmesPlugin.kt`; no desktop, nada é suportado.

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
use desktop::Alarmes;
#[cfg(target_os = "android")]
use mobile::Alarmes;

pub use error::{Error, Result};
pub use models::*;

pub trait AlarmesExt<R: Runtime> {
    fn alarmes(&self) -> &Alarmes<R>;
}

impl<R: Runtime, T: Manager<R>> AlarmesExt<R> for T {
    fn alarmes(&self) -> &Alarmes<R> {
        self.state::<Alarmes<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("alarmes")
        .invoke_handler(tauri::generate_handler![
            commands::agendar,
            commands::cancelar,
            commands::listar,
            commands::diagnostico,
            commands::pedir_notificacoes,
            commands::abrir_ajuste_bateria,
            commands::abrir_ajuste_alarmes,
        ])
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            let alarmes = mobile::init(app, api)?;
            #[cfg(not(target_os = "android"))]
            let alarmes = desktop::init(app, api)?;
            app.manage(alarmes);
            Ok(())
        })
        .build()
}
