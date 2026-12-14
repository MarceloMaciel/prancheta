mod banco;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(banco::URL, banco::migracoes())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![banco::executar_lote])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a Prancheta");
}
