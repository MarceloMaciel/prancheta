#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_ping::init())
        .plugin(tauri_plugin_alarmes::init())
        .plugin(tauri_plugin_voz::init())
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o app");
}
