//! Banco da Prancheta: migrações do `tauri-plugin-sql` e o comando `executar_lote`.
//!
//! O frontend só lê pelo plugin (a capability não libera `sql:allow-execute`). Toda escrita
//! chega aqui como um lote montado pela camada de operações em TS (`packages/sync/src/lote.ts`)
//! e roda numa transação do sqlx, numa conexão só do pool do plugin (arquitetura §13, S1.4):
//! a linha e a operação com HLC são gravadas juntas ou nenhuma das duas (invariante 1).

use serde::Deserialize;
use serde_json::Value;
use tauri::State;
use tauri_plugin_sql::{DbInstances, DbPool, Migration, MigrationKind};

/// Mesmo texto usado no `Database.load` do frontend (`apps/app/src/dados/banco.ts`).
pub const URL: &str = "sqlite:prancheta.db";

/// As migrações vêm de `packages/dominio/sql`, a mesma fonte dos testes do esquema.
/// Uma migração publicada nunca muda: o sqlx guarda o checksum e recusa abrir o banco.
pub fn migracoes() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "esquema_v1",
            sql: include_str!("../../../../packages/dominio/sql/0001_esquema_v1.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "preferencia_local",
            sql: include_str!("../../../../packages/dominio/sql/0002_preferencia_local.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "adiada_ate",
            sql: include_str!("../../../../packages/dominio/sql/0003_adiada_ate.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "nota_ocorrencia",
            sql: include_str!("../../../../packages/dominio/sql/0004_nota_ocorrencia.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

#[derive(Deserialize)]
pub struct Comando {
    sql: String,
    args: Vec<Value>,
}

/// Executa os comandos em ordem numa transação. Devolve as linhas afetadas por comando.
/// Qualquer erro desfaz tudo. As mensagens de erro nunca incluem os valores (invariante 4).
#[tauri::command]
pub async fn executar_lote(
    instancias: State<'_, DbInstances>,
    lote: Vec<Comando>,
) -> Result<Vec<u64>, String> {
    let mapa = instancias.0.read().await;
    let Some(DbPool::Sqlite(pool)) = mapa.get(URL) else {
        return Err("o banco não está aberto".into());
    };

    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    let mut linhas = Vec::with_capacity(lote.len());
    for (posicao, comando) in lote.into_iter().enumerate() {
        let mut consulta = sqlx::query(sqlx::AssertSqlSafe(comando.sql));
        for arg in comando.args {
            consulta = match arg {
                Value::Null => consulta.bind(None::<String>),
                Value::String(texto) => consulta.bind(texto),
                // Inteiro como INTEGER (o plugin manda todo número como REAL).
                Value::Number(n) => match n.as_i64() {
                    Some(inteiro) => consulta.bind(inteiro),
                    None => consulta.bind(n.as_f64().ok_or("número fora do intervalo")?),
                },
                _ => return Err(format!("comando {posicao}: argumento de tipo não suportado")),
            };
        }
        // Sem commit, o `tx` é desfeito ao sair da função.
        let resultado = consulta
            .execute(&mut *tx)
            .await
            .map_err(|e| format!("comando {posicao}: {e}"))?;
        linhas.push(resultado.rows_affected());
    }
    tx.commit().await.map_err(|e| e.to_string())?;
    Ok(linhas)
}
