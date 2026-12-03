//! A game before its first turn: hosting it, setting it up and starting it.

use domain::setup;
use spacetimedb::rand::Rng;
use spacetimedb::{ReducerContext, Table, reducer};

use crate::game::helpers;
use crate::game::table::{Game, Phase, Step, game};
use crate::memo::helpers::post;
use crate::rep::{Rep, rep};
use crate::seat::helpers::{mine, named, sit};
use crate::seat::{Seat, seat};
use crate::unemployed::{Unemployed, unemployed};

/// The caller's game, if they host it and it hasn't started.
fn hosted_lobby(ctx: &ReducerContext) -> Result<Game, String> {
    let seat = mine(ctx)?;
    let row = ctx.db.game().id().find(seat.game_id).ok_or("That game is gone")?;
    if row.host != ctx.sender() {
        return Err("Only the host does that".to_string());
    }
    if row.phase != Phase::Lobby {
        return Err("The game has already started".to_string());
    }
    Ok(row)
}

fn win_target(target: u8) -> Result<u8, String> {
    match setup::win_target_problem(target) {
        Some(problem) => Err(problem.to_string()),
        None => Ok(target),
    }
}

/// Opens a table, with the caller as its host and first boss.
#[reducer]
pub fn host_game(ctx: &ReducerContext, win_target: u8) -> Result<(), String> {
    let name = named(ctx)?;
    let row = ctx.db.game().insert(Game {
        id: 0,
        name: format!("{name}'s office"),
        host: ctx.sender(),
        phase: Phase::Lobby,
        win_target: self::win_target(win_target)?,
        turn: 0,
        step: Step::Choose,
        employs_left: 0,
        winner: None,
        unemployed: 0,
        created: ctx.timestamp,
    });
    sit(ctx, row.id, 0)
}

/// Changes how many representatives under one of yours win the game.
#[reducer]
pub fn set_win_target(ctx: &ReducerContext, win_target: u8) -> Result<(), String> {
    let row = hosted_lobby(ctx)?;
    ctx.db.game().id().update(Game { win_target: self::win_target(win_target)?, ..row });
    Ok(())
}

/// Starts the game: a shuffled turn order, a hundred unemployed and two representatives a guild.
#[reducer]
pub fn start_game(ctx: &ReducerContext) -> Result<(), String> {
    let row = hosted_lobby(ctx)?;
    let seats = helpers::seats(ctx, row.id);
    let picks: Vec<_> = seats.iter().map(|seat| seat.kind.and_then(domain::kind::Kind::from_code)).collect();
    if let Some(problem) = setup::start_problem(&picks) {
        return Err(problem.to_string());
    }

    let mut rng = ctx.rng();
    let order = setup::seating(seats.len(), &mut |below| rng.gen_range(0..below));
    let mut first = None;
    for (chair, &sitter) in order.iter().enumerate() {
        let seat = &seats[sitter];
        if chair == 0 {
            first = Some(seat.identity);
        }
        ctx.db.seat().id().update(Seat { chair: chair as u8, resume: 0, ..seat.clone() });
    }

    let game_id = row.id;
    let mut unemployed = 0;
    for kind in setup::deck() {
        ctx.db.unemployed().insert(Unemployed { id: 0, game_id, kind: kind.code() });
        unemployed += 1;
    }
    for (kind, guild, level) in setup::opening_board() {
        ctx.db.rep().insert(Rep { id: 0, game_id, kind: kind.code(), guild, level });
    }
    ctx.db.game().id().update(Game {
        phase: Phase::Playing,
        turn: 0,
        step: Step::Choose,
        employs_left: 0,
        winner: None,
        unemployed,
        ..row
    });
    if let Some(first) = first {
        post(ctx, game_id, format!("The game begins. {} goes first.", helpers::name_of(ctx, first)));
    }
    Ok(())
}
