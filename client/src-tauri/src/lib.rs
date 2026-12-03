//! The desktop shell: a window on the built client, and the player's Clanker account, which a
//! page in a browser keeps in `localStorage` and the desktop in a file every Clanker program
//! shares (`account.rs`). The page reaches it through the four commands below, only when it
//! finds itself in the shell; everything else is the same page the browser gets.

mod account;

/// The tokens kept for `provider`, `clanker` or `test`, or null.
#[tauri::command]
async fn account_held(provider: String) -> Result<Option<account::Held>, String> {
    blocking(move || account::held(&provider)).await
}

/// Refreshes the tokens if they are near their end and no other program is refreshing them.
#[tauri::command]
async fn account_refresh(provider: String) -> Result<account::Refreshed, String> {
    blocking(move || account::refresh(&provider)).await
}

/// Signs in through the system's browser; done when the browser comes back.
#[tauri::command]
async fn account_sign_in(provider: String) -> Result<account::Held, String> {
    blocking(move || account::sign_in(&provider)).await
}

/// Gives up a sign-in that waits for the browser.
#[tauri::command]
fn account_give_up() {
    account::give_up();
}

/// Forgets the sign-in, for every Clanker program of this machine.
#[tauri::command]
fn account_sign_out(provider: String) -> Result<(), String> {
    account::sign_out(&provider)
}

async fn blocking<T: Send + 'static>(work: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work).await.map_err(|error| error.to_string())?
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            account_held,
            account_refresh,
            account_sign_in,
            account_give_up,
            account_sign_out
        ])
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
