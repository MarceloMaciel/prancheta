//! S1.4: migrações do banco do spike.
//!
//! Para testar a migração com dados já existentes, rode primeiro só com a v1:
//! compile com `SPIKE_SQL_V1=1` (variável lida na compilação, vale também para o APK),
//! crie algumas notas, e depois rode sem a variável para aplicar a v2.

use tauri_plugin_sql::{Migration, MigrationKind};

pub const URL: &str = "sqlite:spike.db";

pub fn migracoes() -> Vec<Migration> {
    let mut lista = vec![Migration {
        version: 1,
        description: "cria_nota",
        sql: "CREATE TABLE nota (
                id TEXT PRIMARY KEY,
                texto TEXT NOT NULL,
                criado_em INTEGER NOT NULL,
                apagado_em INTEGER
              );",
        kind: MigrationKind::Up,
    }];
    // Só "1" deixa a v2 de fora: um "2" esquecido no terminal já fez o app voltar para a v1
    // com um banco na v2, e o sqlx recusa abrir ("migration 2 was previously applied…").
    if !matches!(option_env!("SPIKE_SQL_V1"), Some("1")) {
        lista.push(Migration {
            version: 2,
            description: "nota_feita",
            sql: "ALTER TABLE nota ADD COLUMN feita INTEGER NOT NULL DEFAULT 0;",
            kind: MigrationKind::Up,
        });
    }
    lista
}
