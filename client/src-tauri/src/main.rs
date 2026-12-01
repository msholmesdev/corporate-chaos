// No console window beside the game on Windows, in release.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    corporate_chaos_lib::run();
}
