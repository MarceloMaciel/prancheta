use tauri::{command, AppHandle, Runtime};

use crate::{models::*, PingExt, Result};

#[command]
pub(crate) async fn ping<R: Runtime>(app: AppHandle<R>, payload: PingRequest) -> Result<PingResponse> {
    app.ping().ping(payload)
}
