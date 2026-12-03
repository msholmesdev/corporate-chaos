//! The browser's copy of `domain`: the same code the module runs, so the client gives the
//! server's answers before it asks. Thin wrappers only: no rule is written here.

use domain::kind::Kind;
use domain::{name, setup, work};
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

/// How many kinds of employee there are: their codes are 0 to one less.
#[wasm_bindgen]
pub fn kind_count() -> u8 {
    Kind::ALL.len() as u8
}

/// "Gold Digger". Nothing for a code no kind has, here and below.
#[wasm_bindgen]
pub fn kind_name(code: u8) -> Option<String> {
    Kind::from_code(code).map(|kind| kind.name().to_string())
}

/// "gold_digger": the kind's picture is `art/KEY.png`.
#[wasm_bindgen]
pub fn kind_key(code: u8) -> Option<String> {
    Kind::from_code(code).map(|kind| kind.key().to_string())
}

/// "Get rich quick".
#[wasm_bindgen]
pub fn kind_ability(code: u8) -> Option<String> {
    Kind::from_code(code).map(|kind| kind.ability().to_string())
}

/// "Hire 2": the work in a few words, for a small card.
#[wasm_bindgen]
pub fn kind_brief(code: u8) -> Option<String> {
    Kind::from_code(code).map(|kind| kind.brief().to_string())
}

/// What the kind's work does, as the card says it.
#[wasm_bindgen]
pub fn kind_text(code: u8) -> Option<String> {
    Kind::from_code(code).map(|kind| kind.text().to_string())
}

/// Whether a Pirate may take an employee of this kind from a company.
#[wasm_bindgen]
pub fn plunderable(code: u8) -> bool {
    Kind::from_code(code).is_some_and(work::plunderable)
}

/// Why a game with these picks can't start, or nothing if it can. One pick a boss: a kind's
/// code, or -1 for a boss who hasn't picked.
#[wasm_bindgen]
pub fn start_problem(picks: Vec<i16>) -> Option<String> {
    let picks: Vec<Option<Kind>> =
        picks.iter().map(|&code| u8::try_from(code).ok().and_then(Kind::from_code)).collect();
    setup::start_problem(&picks).map(|problem| problem.to_string())
}

#[wasm_bindgen]
pub fn min_bosses() -> u32 {
    setup::MIN_BOSSES as u32
}

#[wasm_bindgen]
pub fn max_bosses() -> u32 {
    setup::MAX_BOSSES as u32
}

#[wasm_bindgen]
pub fn win_target_min() -> u8 {
    setup::WIN_TARGET_MIN
}

#[wasm_bindgen]
pub fn win_target_max() -> u8 {
    setup::WIN_TARGET_MAX
}

#[wasm_bindgen]
pub fn win_target_default() -> u8 {
    setup::WIN_TARGET_DEFAULT
}

/// Employees hired by H.R.
#[wasm_bindgen]
pub fn hr_hires() -> u8 {
    setup::HR_HIRES
}

/// Employees employed by Accounting.
#[wasm_bindgen]
pub fn accounting_employs() -> u8 {
    setup::ACCOUNTING_EMPLOYS
}
