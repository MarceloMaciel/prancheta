fn main() {
    // S1.4: `banco.rs` lê esta variável com `option_env!`; recompila quando ela mudar.
    println!("cargo:rerun-if-env-changed=SPIKE_SQL_V1");
    tauri_build::build()
}
