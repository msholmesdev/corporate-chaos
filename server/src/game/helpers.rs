//! A game between its rows and `domain`: load the rows as a `domain::game::Game`, and write back
//! what a play changed.

use domain::game::{self as rules, Card, Place};
use domain::kind::Kind;
use spacetimedb::{Identity, ReducerContext, Table};

use crate::company::{Company, company};
use crate::game::table::{Game, Phase, Step, game};
use crate::memo::memo;
use crate::player::player;
use crate::rep::{Rep, rep};
use crate::resume::{Resume, resume};
use crate::seat::{Seat, seat};
use crate::unemployed::{Unemployed, unemployed};

pub fn kind(code: u8) -> Result<Kind, String> {
    Kind::from_code(code).ok_or_else(|| format!("No employee has the code {code}"))
}

/// A game's bosses, by chair.
pub fn seats(ctx: &ReducerContext, game_id: u64) -> Vec<Seat> {
    let mut seats: Vec<Seat> = ctx.db.seat().game_id().filter(game_id).collect();
    seats.sort_by_key(|seat| seat.chair);
    seats
}

/// What to call a player in the log.
pub fn name_of(ctx: &ReducerContext, identity: Identity) -> String {
    ctx.db.player().identity().find(identity).and_then(|player| player.name).unwrap_or_else(|| "A boss".to_string())
}

fn step_of(step: Step) -> rules::Step {
    match step {
        Step::Choose => rules::Step::Choose,
        Step::Manage => rules::Step::Manage,
        Step::Account => rules::Step::Account,
    }
}

fn step_row(step: rules::Step) -> Step {
    match step {
        rules::Step::Choose => Step::Choose,
        rules::Step::Manage => Step::Manage,
        rules::Step::Account => Step::Account,
    }
}

/// The game in play, from its rows. `seats` are its bosses by chair, each chair its index.
pub fn load(ctx: &ReducerContext, row: &Game, seats: &[Seat]) -> Result<rules::Game, String> {
    let bosses = seats
        .iter()
        .map(|seat| seat.kind.ok_or_else(|| "A boss has no representatives".to_string()).and_then(kind))
        .collect::<Result<Vec<Kind>, String>>()?;

    let mut cards = Vec::new();
    for card in ctx.db.unemployed().game_id().filter(row.id) {
        cards.push(Card { id: card.id, kind: kind(card.kind)?, place: Place::Unemployed, ready: false, fresh: false });
    }
    for card in ctx.db.resume().game_id().filter(row.id) {
        let place = Place::Resume(card.chair);
        cards.push(Card { id: card.id, kind: kind(card.kind)?, place, ready: false, fresh: card.fresh });
    }
    for card in ctx.db.company().game_id().filter(row.id) {
        let place = Place::Company(card.chair);
        cards.push(Card { id: card.id, kind: kind(card.kind)?, place, ready: card.ready, fresh: card.fresh });
    }
    // One order whatever table a card is in, so a roll means the same card on every load.
    cards.sort_by_key(|card| card.id);

    let mut reps = Vec::new();
    for rep in ctx.db.rep().game_id().filter(row.id) {
        reps.push(rules::Rep { id: rep.id, kind: kind(rep.kind)?, guild: rep.guild, level: rep.level });
    }
    reps.sort_by_key(|rep| rep.id);

    Ok(rules::Game {
        bosses,
        cards,
        reps,
        turn: row.turn,
        step: step_of(row.step),
        employs_left: row.employs_left,
        win_target: row.win_target,
        winner: row.winner,
    })
}

/// Writes the rows that differ between `before`, as loaded, and `after`, as played.
pub fn store(ctx: &ReducerContext, row: Game, seats: &[Seat], before: &rules::Game, after: &rules::Game) {
    let game_id = row.id;
    // A play moves and marks cards, and never adds, drops or reorders them.
    for (old, new) in before.cards.iter().zip(&after.cards) {
        if old == new {
            continue;
        }
        match old.place {
            Place::Unemployed => ctx.db.unemployed().id().delete(old.id),
            Place::Resume(_) => ctx.db.resume().id().delete(old.id),
            Place::Company(_) => ctx.db.company().id().delete(old.id),
        };
        let (id, kind) = (new.id, new.kind.code());
        match new.place {
            Place::Unemployed => {
                ctx.db.unemployed().insert(Unemployed { id, game_id, kind });
            }
            Place::Resume(chair) => {
                let owner = seats[chair as usize].identity;
                ctx.db.resume().insert(Resume { id, game_id, owner, chair, kind, fresh: new.fresh });
            }
            Place::Company(chair) => {
                ctx.db.company().insert(Company { id, game_id, chair, kind, ready: new.ready, fresh: new.fresh });
            }
        }
    }
    for (old, new) in before.reps.iter().zip(&after.reps) {
        if old != new {
            ctx.db.rep().id().update(Rep {
                id: new.id,
                game_id,
                kind: new.kind.code(),
                guild: new.guild,
                level: new.level,
            });
        }
    }
    for seat in seats {
        let resume = after.count(Place::Resume(seat.chair)) as u32;
        if resume != seat.resume {
            ctx.db.seat().id().update(Seat { resume, ..seat.clone() });
        }
    }
    ctx.db.game().id().update(Game {
        phase: if after.winner.is_some() { Phase::Over } else { row.phase },
        turn: after.turn,
        step: step_row(after.step),
        employs_left: after.employs_left,
        winner: after.winner,
        unemployed: after.count(Place::Unemployed) as u32,
        ..row
    });
}

/// Removes a game and every row of it.
pub fn close(ctx: &ReducerContext, game_id: u64) {
    ctx.db.seat().game_id().delete(game_id);
    ctx.db.unemployed().game_id().delete(game_id);
    ctx.db.resume().game_id().delete(game_id);
    ctx.db.company().game_id().delete(game_id);
    ctx.db.rep().game_id().delete(game_id);
    ctx.db.memo().game_id().delete(game_id);
    ctx.db.game().id().delete(game_id);
}
