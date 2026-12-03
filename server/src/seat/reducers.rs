use domain::kind::Kind;
use domain::setup;
use spacetimedb::{ReducerContext, reducer};

use crate::game::helpers::{kind, seats};
use crate::game::table::{Phase, game};
use crate::seat::helpers::{leave, mine, named, sit};
use crate::seat::table::{Seat, seat};

/// Sits the caller down at a game that hasn't started.
#[reducer]
pub fn join_game(ctx: &ReducerContext, game_id: u64) -> Result<(), String> {
    named(ctx)?;
    let row = ctx.db.game().id().find(game_id).ok_or("That game is gone")?;
    if row.phase != Phase::Lobby {
        return Err("That game has already started".to_string());
    }
    let seated = seats(ctx, game_id);
    if let Some(problem) = setup::join_problem(seated.len()) {
        return Err(problem.to_string());
    }
    let chair = seated.last().map_or(0, |last| last.chair.saturating_add(1));
    sit(ctx, game_id, chair)
}

/// Takes the caller from their table: see `seat::helpers::leave`.
#[reducer]
pub fn leave_game(ctx: &ReducerContext) -> Result<(), String> {
    leave(ctx, mine(ctx)?);
    Ok(())
}

/// Picks whose representatives are the caller's, before the game starts. One kind a boss.
#[reducer]
pub fn pick_representatives(ctx: &ReducerContext, pick: u8) -> Result<(), String> {
    let mine = mine(ctx)?;
    let row = ctx.db.game().id().find(mine.game_id).ok_or("That game is gone")?;
    if row.phase != Phase::Lobby {
        return Err("The game has already started".to_string());
    }
    let pick = kind(pick)?;
    let others: Vec<Option<Kind>> = seats(ctx, row.id)
        .iter()
        .filter(|seat| seat.id != mine.id)
        .map(|seat| seat.kind.and_then(Kind::from_code))
        .collect();
    if let Some(problem) = setup::pick_problem(&others, pick) {
        return Err(problem.to_string());
    }
    ctx.db.seat().id().update(Seat { kind: Some(pick.code()), ..mine });
    Ok(())
}
