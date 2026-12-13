// Sem janela de console no Windows em release. Não remover.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    prancheta_lib::run()
}
