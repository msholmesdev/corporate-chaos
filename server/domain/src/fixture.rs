//! A table to test on: cards 0 to 99 in [`crate::setup::deck`]'s order, representatives from 1000.

use crate::game::{CardId, Game, Place, RepId};
use crate::kind::Kind;
use crate::setup::{WIN_TARGET_DEFAULT, new_game};

pub fn game(bosses: &[Kind]) -> Game {
    let cards: Vec<CardId> = (0..100).collect();
    let reps: Vec<RepId> = (1000..1020).collect();
    new_game(bosses.to_vec(), WIN_TARGET_DEFAULT, &cards, &reps)
}

/// The representative of `kind` that starts at `level` of its own guild.
pub fn rep_id(kind: Kind, level: u8) -> RepId {
    1000 + kind.code() as u64 * 2 + level as u64
}

/// A roll that always takes the first.
pub fn first(_below: usize) -> usize {
    0
}

/// Moves an unemployed `kind` to `place`, and gives its id.
pub fn give(game: &mut Game, kind: Kind, place: Place) -> CardId {
    let card = game
        .cards
        .iter_mut()
        .find(|card| card.kind == kind && card.place == Place::Unemployed)
        .expect("one of each kind is still unemployed");
    card.place = place;
    card.id
}
