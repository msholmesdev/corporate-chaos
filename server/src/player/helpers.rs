use spacetimedb::{ReducerContext, Table};

use crate::player::table::{Player, player};

/// Counts the caller's connection, making their row on the first.
pub fn connect(ctx: &ReducerContext) {
    match ctx.db.player().identity().find(ctx.sender()) {
        Some(row) => {
            let connections = row.connections.saturating_add(1);
            ctx.db.player().identity().update(Player { connections, last_seen: ctx.timestamp, ..row });
        }
        None => {
            ctx.db.player().insert(Player { identity: ctx.sender(), name: None, connections: 1, last_seen: ctx.timestamp });
        }
    }
}

/// Counts the caller's connection closed, and when.
pub fn disconnect(ctx: &ReducerContext) {
    if let Some(row) = ctx.db.player().identity().find(ctx.sender()) {
        let connections = row.connections.saturating_sub(1);
        ctx.db.player().identity().update(Player { connections, last_seen: ctx.timestamp, ..row });
    }
}
