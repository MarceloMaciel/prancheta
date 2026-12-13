mod banco;
#[cfg(windows)]
mod google;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(banco::URL, banco::migracoes())
                .build(),
        )
        .plugin(tauri_plugin_ping::init())
        .plugin(tauri_plugin_alarmes::init())
        .plugin(tauri_plugin_voz::init())
        .plugin(tauri_plugin_google_auth::init())
        .plugin(tauri_plugin_saf::init());

    // S1.3 no desktop: OAuth do Google Drive em Rust. No Android vai pelo plugin Kotlin.
    #[cfg(windows)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        google::google_estado,
        google::google_entrar,
        google::google_sair,
        google::google_drive_teste,
    ]);

    builder
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o app");
}
