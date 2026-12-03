//! Before the first turn: who may sit down, what they pick, and what the table starts with.

use crate::game::{Card, CardId, Game, Place, Rep, RepId, Step};
use crate::kind::Kind;
use crate::refusal::Refusal;

pub const MIN_BOSSES: usize = 2;
pub const MAX_BOSSES: usize = 6;

/// Of each employee among the unemployed: 100 in all.
pub const COPIES: usize = 10;
/// Of each kind on the board, both starting in their own guild.
pub const REPS_PER_GUILD: u8 = 2;

/// Representatives under one of yours that win the game. The host picks within the bounds.
pub const WIN_TARGET_MIN: u8 = 3;
pub const WIN_TARGET_MAX: u8 = 15;
pub const WIN_TARGET_DEFAULT: u8 = 10;

/// Employees hired by H.R., and employed by Accounting.
pub const HR_HIRES: u8 = 3;
pub const ACCOUNTING_EMPLOYS: u8 = 2;

pub fn win_target_problem(target: u8) -> Option<Refusal> {
    (!(WIN_TARGET_MIN..=WIN_TARGET_MAX).contains(&target)).then_some(Refusal::WinTarget)
}

/// Whether one more boss may sit at a table of `seated`.
pub fn join_problem(seated: usize) -> Option<Refusal> {
    (seated >= MAX_BOSSES).then_some(Refusal::TooManyBosses)
}

/// Whether a boss may pick `pick`, given what the other bosses have.
pub fn pick_problem(others: &[Option<Kind>], pick: Kind) -> Option<Refusal> {
    others.contains(&Some(pick)).then_some(Refusal::Taken)
}

/// Whether the game may start with these picks, one a boss.
pub fn start_problem(picks: &[Option<Kind>]) -> Option<Refusal> {
    if picks.len() < MIN_BOSSES {
        return Some(Refusal::TooFewBosses);
    }
    if picks.len() > MAX_BOSSES {
        return Some(Refusal::TooManyBosses);
    }
    for (index, pick) in picks.iter().enumerate() {
        match pick {
            None => return Some(Refusal::NotEveryonePicked),
            Some(_) if picks[..index].contains(pick) => return Some(Refusal::Taken),
            Some(_) => {}
        }
    }
    None
}

/// The turn order for `count` bosses: who sits where, shuffled. `roll(n)` is a number below `n`.
pub fn seating(count: usize, roll: &mut dyn FnMut(usize) -> usize) -> Vec<usize> {
    let mut order: Vec<usize> = (0..count).collect();
    for last in (1..count).rev() {
        order.swap(last, roll(last + 1) % (last + 1));
    }
    order
}

/// The unemployed at the start, in no order.
pub fn deck() -> Vec<Kind> {
    Kind::ALL.into_iter().flat_map(|kind| [kind; COPIES]).collect()
}

/// The board at the start, as (kind, guild, level): each guild holds its own two.
pub fn opening_board() -> Vec<(Kind, u8, u8)> {
    Kind::ALL.into_iter().flat_map(|kind| (0..REPS_PER_GUILD).map(move |level| (kind, kind.code(), level))).collect()
}

/// The first turn of a game. `cards` and `reps` give the ids of [`deck`] and [`opening_board`], in their order.
pub fn new_game(bosses: Vec<Kind>, win_target: u8, cards: &[CardId], reps: &[RepId]) -> Game {
    let cards = deck()
        .into_iter()
        .zip(cards)
        .map(|(kind, &id)| Card { id, kind, place: Place::Unemployed, ready: false, fresh: false })
        .collect();
    let reps =
        opening_board().into_iter().zip(reps).map(|((kind, guild, level), &id)| Rep { id, kind, guild, level }).collect();
    Game { bosses, cards, reps, turn: 0, step: Step::Choose, employs_left: 0, win_target, winner: None }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_hundred_unemployed_and_twenty_representatives() {
        assert_eq!(deck().len(), 100);
        assert_eq!(deck().iter().filter(|&&kind| kind == Kind::Karen).count(), 10);
        let board = opening_board();
        assert_eq!(board.len(), 20);
        assert!(board.iter().all(|&(kind, guild, level)| guild == kind.code() && level < 2));
    }

    #[test]
    fn a_game_starts_with_nothing() {
        let ids: Vec<u64> = (0..100).collect();
        let game = new_game(vec![Kind::Farmer, Kind::Pirate], 10, &ids, &ids[..20]);
        assert_eq!(game.count(Place::Unemployed), 100);
        assert_eq!((game.turn, game.step, game.winner), (0, Step::Choose, None));
    }

    #[test]
    fn picks_are_one_a_boss() {
        assert_eq!(pick_problem(&[Some(Kind::Farmer), None], Kind::Farmer), Some(Refusal::Taken));
        assert_eq!(pick_problem(&[Some(Kind::Farmer), None], Kind::Karen), None);
    }

    #[test]
    fn a_start_needs_bosses_who_all_picked() {
        assert_eq!(start_problem(&[Some(Kind::Farmer)]), Some(Refusal::TooFewBosses));
        assert_eq!(start_problem(&[Some(Kind::Farmer), None]), Some(Refusal::NotEveryonePicked));
        assert_eq!(start_problem(&[Some(Kind::Farmer), Some(Kind::Farmer)]), Some(Refusal::Taken));
        assert_eq!(start_problem(&[Some(Kind::Farmer), Some(Kind::Karen)]), None);
        assert_eq!(start_problem(&[Some(Kind::Farmer); 7]), Some(Refusal::TooManyBosses));
        assert_eq!(join_problem(5), None);
        assert_eq!(join_problem(6), Some(Refusal::TooManyBosses));
    }

    #[test]
    fn the_win_target_has_bounds() {
        assert_eq!(win_target_problem(2), Some(Refusal::WinTarget));
        assert_eq!(win_target_problem(WIN_TARGET_DEFAULT), None);
        assert_eq!(win_target_problem(16), Some(Refusal::WinTarget));
        assert_eq!(Refusal::WinTarget.to_string(), "The game is won with 3 to 15 representatives under yours");
    }

    #[test]
    fn seating_is_a_shuffle() {
        let mut order = seating(5, &mut |n| n - 1);
        assert_eq!(order, vec![0, 1, 2, 3, 4]);
        order = seating(5, &mut |_| 0);
        order.sort();
        assert_eq!(order, vec![0, 1, 2, 3, 4]);
        assert_eq!(seating(4, &mut |_| 0), vec![1, 2, 3, 0]);
    }
}
