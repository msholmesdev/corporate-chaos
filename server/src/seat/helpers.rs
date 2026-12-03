use spacetimedb::{ReducerContext, Table};

use crate::game::helpers::{close, name_of};
use crate::game::table::{Game, Phase, game};
use crate::memo::helpers::post;
use crate::player::player;
use crate::resume::resume;
use crate::seat::table::{Seat, seat};

/// The caller's seat, or a refusal if they sit nowhere.
pub fn mine(ctx: &ReducerContext) -> Result<Seat, String> {
    ctx.db.seat().identity().find(ctx.sender()).ok_or_else(|| "You aren't at a table".to_string())
}

/// The caller's name, or a refusal if they haven't picked one: a boss at a table has a name.
pub fn named(ctx: &ReducerContext) -> Result<String, String> {
    ctx.db
        .player()
        .identity()
        .find(ctx.sender())
        .and_then(|player| player.name)
        .ok_or_else(|| "Pick a name first".to_string())
}

/// Seats the caller at a game, or refuses if they sit somewhere already.
pub fn sit(ctx: &ReducerContext, game_id: u64, chair: u8) -> Result<(), String> {
    if ctx.db.seat().identity().find(ctx.sender()).is_some() {
        return Err("You are already at a table".to_string());
    }
    ctx.db.seat().insert(Seat { id: 0, game_id, identity: ctx.sender(), chair, kind: None, resume: 0 });
    Ok(())
}

/// Takes a boss from their table. A host leaving a lobby closes it, a boss walking out of a game
/// ends it for everyone, and the last boss to leave takes the table with them.
pub fn leave(ctx: &ReducerContext, seat: Seat) {
    let game_id = seat.game_id;
    let Some(row) = ctx.db.game().id().find(game_id) else {
        ctx.db.seat().id().delete(seat.id);
        return;
    };
    if row.phase == Phase::Lobby && row.host == seat.identity {
        close(ctx, game_id);
        return;
    }
    ctx.db.seat().id().delete(seat.id);
    ctx.db.resume().owner().delete(seat.identity);
    if ctx.db.seat().game_id().filter(game_id).next().is_none() {
        close(ctx, game_id);
    } else if row.phase == Phase::Playing {
        post(ctx, game_id, format!("{} walks out. The game is over.", name_of(ctx, seat.identity)));
        ctx.db.game().id().update(Game { phase: Phase::Over, ..row });
    }
}
