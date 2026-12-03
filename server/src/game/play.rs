//! A turn's reducers. Each is an intent: `domain` decides, and the rows follow.

use domain::event::describe;
use domain::turn::Intent;
use spacetimedb::rand::Rng;
use spacetimedb::{ReducerContext, reducer};

use crate::game::helpers;
use crate::game::table::{Phase, game};
use crate::game::work::Job;
use crate::memo::helpers::post;
use crate::seat::helpers::mine;

/// Plays `intent` for the caller in the game they sit at, or refuses with `domain`'s reason.
fn play(ctx: &ReducerContext, intent: Intent) -> Result<(), String> {
    let seat = mine(ctx)?;
    let row = ctx.db.game().id().find(seat.game_id).ok_or("That game is gone")?;
    match row.phase {
        Phase::Lobby => return Err("The game hasn't started".to_string()),
        Phase::Over => return Err("The game is over".to_string()),
        Phase::Playing => {}
    }
    let seats = helpers::seats(ctx, row.id);
    let before = helpers::load(ctx, &row, &seats)?;
    let mut after = before.clone();
    let mut rng = ctx.rng();
    let events =
        after.play(seat.chair, intent, &mut |below| rng.gen_range(0..below)).map_err(|refusal| refusal.to_string())?;
    let game_id = row.id;
    helpers::store(ctx, row, &seats, &before, &after);

    let names: Vec<String> = seats.iter().map(|seat| helpers::name_of(ctx, seat.identity)).collect();
    let names: Vec<&str> = names.iter().map(String::as_str).collect();
    for event in &events {
        post(ctx, game_id, describe(event, &names));
    }
    Ok(())
}

/// Management: every employee of your company may work this turn.
#[reducer]
pub fn manage(ctx: &ReducerContext) -> Result<(), String> {
    play(ctx, Intent::Manage)
}

/// H.R.: hire 3, and the turn is over.
#[reducer]
pub fn hire(ctx: &ReducerContext) -> Result<(), String> {
    play(ctx, Intent::Hire)
}

/// Accounting: employ 2 from your resume, and the turn is over.
#[reducer]
pub fn account(ctx: &ReducerContext) -> Result<(), String> {
    play(ctx, Intent::Account)
}

/// Employs one from your resume, while you have someone to employ.
#[reducer]
pub fn employ(ctx: &ReducerContext, card: u64) -> Result<(), String> {
    play(ctx, Intent::Employ(card))
}

/// Employs nobody more.
#[reducer]
pub fn stop_employing(ctx: &ReducerContext) -> Result<(), String> {
    play(ctx, Intent::StopEmploying)
}

/// Works `worker`. With `intern`, that Intern of your company works `worker`, new to it this turn.
#[reducer]
pub fn work(ctx: &ReducerContext, worker: u64, intern: Option<u64>, work: Job) -> Result<(), String> {
    play(ctx, Intent::Work { worker, intern, action: work.into() })
}

/// Leaves Management.
#[reducer]
pub fn end_turn(ctx: &ReducerContext) -> Result<(), String> {
    play(ctx, Intent::EndTurn)
}
