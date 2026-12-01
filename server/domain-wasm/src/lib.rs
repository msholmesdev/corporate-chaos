//! The browser's copy of `domain`: the same code the module runs, so the client gives the
//! server's answers before it asks. Thin wrappers only: no rule is written here.

use domain::name;
use wasm_bindgen::prelude::*;

/// The name as the module would store it, or nothing if it would refuse (`domain::name::clean`).
#[wasm_bindgen]
pub fn clean_name(raw: &str) -> Option<String> {
    name::clean(raw).ok()
}

/// Why the module would refuse the name, or nothing if it would take it.
#[wasm_bindgen]
pub fn name_problem(raw: &str) -> Option<String> {
    name::clean(raw).err().map(|problem| problem.to_string())
}

/// The most characters a name has.
#[wasm_bindgen]
pub fn name_max() -> u32 {
    name::MAX as u32
}
