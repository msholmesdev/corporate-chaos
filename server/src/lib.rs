//! Corporate Chaos: the SpacetimeDB module (crate root). Wiring only: the lifecycle reducers
//! and one `pub mod` per table; each table's reducers and helpers sit in its folder. Rules
//! live in `domain`, which the browser runs too.

use spacetimedb::{ReducerContext, reducer};

pub mod player;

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
