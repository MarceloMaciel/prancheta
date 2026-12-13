const COMMANDS: &[&str] = &[
    "agendar",
    "cancelar",
    "listar",
    "diagnostico",
    "pedir_notificacoes",
    "abrir_ajuste_bateria",
    "abrir_ajuste_alarmes",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
