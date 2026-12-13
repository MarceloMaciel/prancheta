// Comandos implementados só no Kotlin: no Android, o Tauri repassa ao código nativo os comandos
// que o Rust não trata (convertendo para camelCase). A lista existe para gerar as permissões (ACL).
const COMMANDS: &[&str] = &[
    "disponibilidade",
    "baixar_pacote",
    "ouvir",
    "parar",
    "cancelar",
    "request_permissions",
    "register_listener",
    "remove_listener",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
