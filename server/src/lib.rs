//! Corporate Chaos: the SpacetimeDB module (crate root). Wiring only: the lifecycle reducers
//! and one `pub mod` per table; each table's reducers and helpers sit in its folder. Rules
//! live in `domain`, which the browser runs too.
//!
//! A game is its `game` row, a `seat` a boss, the board's `rep` rows and its employees, each a
//! row of the table for where it is: `unemployed` (the deck, private), `resume` (a hand, private,
//! shown to its owner by the `my_resume` view) or `company` (on the table, public).

use spacetimedb::{ReducerContext, reducer};

pub mod company;
pub mod game;
pub mod memo;
pub mod player;
pub mod rep;
pub mod resume;
pub mod seat;
pub mod unemployed;

/// Makes the caller's player row on their first connection, and counts this one.
#[reducer(client_connected)]
pub fn client_connected(ctx: &ReducerContext) {
    player::helpers::connect(ctx);
}

/// Counts the connection closed, and notes when.
#[reducer(client_disconnected)]
pub fn client_disconnected(ctx: &ReducerContext) {
    player::helpers::disconnect(ctx);
}
