// Comandos implementados só no Kotlin (como no plugin de voz). A lista gera as permissões (ACL).
const COMMANDS: &[&str] = &[
    "estado",
    "escolher_pasta",
    "listar",
    "ler",
    "escrever",
    "apagar",
    "carga",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
