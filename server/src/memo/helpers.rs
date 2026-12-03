use spacetimedb::{ReducerContext, Table};

use crate::memo::table::{Memo, memo};

/// Adds a line to a game's log.
pub fn post(ctx: &ReducerContext, game_id: u64, text: String) {
    ctx.db.memo().insert(Memo { id: 0, game_id, text });
}
