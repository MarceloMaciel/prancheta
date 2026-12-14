// Conexão com o SQLite pelo tauri-plugin-sql. O frontend só lê por aqui: a capability não libera
// `sql:allow-execute`, e toda escrita vai por `escrita.ts` → comando Rust `executar_lote`.

import Database from "@tauri-apps/plugin-sql";

/** Mesmo texto de `URL` em `src-tauri/src/banco.rs`. */
const URL_BANCO = "sqlite:prancheta.db";

let aberto: Promise<Database> | undefined;

/** Abre o banco uma vez só (as migrações rodam aqui). Se falhar, a próxima chamada tenta de novo. */
export function abrirBanco(): Promise<Database> {
  aberto ??= Database.load(URL_BANCO).catch((erro: unknown) => {
    aberto = undefined;
    throw erro;
  });
  return aberto;
}
