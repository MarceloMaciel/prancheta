// Comandos implementados só no Kotlin (o Tauri repassa ao código nativo no Android).
// A lista existe para gerar as permissões (ACL).
const COMMANDS: &[&str] = &["autorizar", "drive_teste"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .build();
}
