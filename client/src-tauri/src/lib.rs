//! The desktop shell: a window on the built client, and nothing else. The client is the same
//! page the browser gets and calls nothing of Tauri's, so the shell can be swapped for another.

pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("the window could not be opened");
}
