use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgendarRequest {
    pub id: String,
    /// Instante do disparo em milissegundos desde a época (UTC).
    pub quando: i64,
    pub titulo: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CancelarRequest {
    pub id: String,
}
