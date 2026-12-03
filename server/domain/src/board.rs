//! The guild board: representatives moving up, down and across, and the guild that wins the game.

use crate::game::{Game, Rep, RepId, Seat};
use crate::kind::Kind;
use crate::refusal::Refusal;

/// A guild by its code, or a refusal if there is none.
pub fn guild(code: u8) -> Result<Kind, Refusal> {
    Kind::from_code(code).ok_or(Refusal::NoSuchGuild)
}

impl Game {
    pub fn guild_size(&self, guild: u8) -> u8 {
        self.reps.iter().filter(|rep| rep.guild == guild).count() as u8
    }

    fn rep_index(&self, id: RepId) -> Result<usize, Refusal> {
        self.reps.iter().position(|rep| rep.id == id).ok_or(Refusal::NoSuchRepresentative)
    }

    fn at(&self, guild: u8, level: u8) -> Option<usize> {
        self.reps.iter().position(|rep| rep.guild == guild && rep.level == level)
    }

    /// Moves a representative one level, trading places with whoever stands there. Gives the
    /// representative as it was.
    fn step_rep(&mut self, id: RepId, up: bool) -> Result<Rep, Refusal> {
        let index = self.rep_index(id)?;
        let before = self.reps[index].clone();
        let edge = if up { Refusal::AlreadyTop } else { Refusal::AlreadyBottom };
        let level = if up { before.level.checked_add(1) } else { before.level.checked_sub(1) }.ok_or(edge)?;
        let other = self.at(before.guild, level).ok_or(edge)?;
        self.reps[other].level = before.level;
        self.reps[index].level = level;
        Ok(before)
    }

    pub(crate) fn level_up(&mut self, id: RepId) -> Result<Rep, Refusal> {
        self.step_rep(id, true)
    }

    pub(crate) fn demote(&mut self, id: RepId) -> Result<Rep, Refusal> {
        self.step_rep(id, false)
    }

    /// Takes the lowest representative of `from` to the bottom of `to`. Gives who was driven.
    pub(crate) fn drive(&mut self, from: u8, to: u8) -> Result<Kind, Refusal> {
        guild(from)?;
        guild(to)?;
        if from == to {
            return Err(Refusal::SameGuild);
        }
        let passenger = self.at(from, 0).ok_or(Refusal::EmptyGuild)?;
        for (index, rep) in self.reps.iter_mut().enumerate() {
            if index == passenger {
                rep.guild = to;
            } else if rep.guild == from {
                rep.level -= 1;
            } else if rep.guild == to {
                rep.level += 1;
            }
        }
        Ok(self.reps[passenger].kind)
    }

    /// The boss whose representative leads a guild with `win_target` under it, and the guild.
    /// The boss whose turn it is comes first, should a move ever crown two.
    pub fn champion(&self) -> Option<(Seat, u8)> {
        let seats = self.bosses.len() as u8;
        (0..seats).map(|offset| (self.turn + offset) % seats).find_map(|seat| {
            let mine = self.bosses[seat as usize];
            self.reps
                .iter()
                .find(|rep| {
                    let size = self.guild_size(rep.guild);
                    rep.kind == mine && rep.level + 1 == size && rep.level >= self.win_target
                })
                .map(|rep| (seat, rep.guild))
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::{game, rep_id};

    fn column(game: &Game, guild: Kind) -> Vec<RepId> {
        let mut reps: Vec<&Rep> = game.reps.iter().filter(|rep| rep.guild == guild.code()).collect();
        reps.sort_by_key(|rep| rep.level);
        reps.iter().map(|rep| rep.id).collect()
    }

    #[test]
    fn a_step_trades_places() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        let (low, high) = (rep_id(Kind::Karen, 0), rep_id(Kind::Karen, 1));
        assert_eq!(game.level_up(high), Err(Refusal::AlreadyTop));
        assert_eq!(game.demote(low), Err(Refusal::AlreadyBottom));
        assert_eq!(game.level_up(low).map(|rep| rep.kind), Ok(Kind::Karen));
        assert_eq!(column(&game, Kind::Karen), vec![high, low]);
        game.demote(low).unwrap();
        assert_eq!(column(&game, Kind::Karen), vec![low, high]);
        assert_eq!(game.level_up(999), Err(Refusal::NoSuchRepresentative));
    }

    #[test]
    fn a_drive_goes_bottom_to_bottom() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        assert_eq!(game.drive(Kind::Karen.code(), Kind::Farmer.code()), Ok(Kind::Karen));
        assert_eq!(column(&game, Kind::Karen), vec![rep_id(Kind::Karen, 1)]);
        assert_eq!(
            column(&game, Kind::Farmer),
            vec![rep_id(Kind::Karen, 0), rep_id(Kind::Farmer, 0), rep_id(Kind::Farmer, 1)]
        );
        game.drive(Kind::Karen.code(), Kind::Farmer.code()).unwrap();
        assert_eq!(game.drive(Kind::Karen.code(), Kind::Farmer.code()), Err(Refusal::EmptyGuild));
        assert_eq!(game.drive(Kind::Farmer.code(), Kind::Farmer.code()), Err(Refusal::SameGuild));
        assert_eq!(game.drive(10, 0), Err(Refusal::NoSuchGuild));
        // Into the emptied guild: the lowest of the Farmer guild is the Karen that came last.
        assert_eq!(game.drive(Kind::Farmer.code(), Kind::Karen.code()), Ok(Kind::Karen));
        assert_eq!(column(&game, Kind::Karen), vec![rep_id(Kind::Karen, 1)]);
    }

    #[test]
    fn the_leader_of_a_tall_enough_guild_wins() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        game.win_target = 3;
        assert_eq!(game.champion(), None);
        game.drive(Kind::Karen.code(), Kind::Pirate.code()).unwrap();
        assert_eq!(game.champion(), None);
        game.drive(Kind::Karen.code(), Kind::Pirate.code()).unwrap();
        assert_eq!(game.champion(), Some((1, Kind::Pirate.code())));
        // Nobody's representative on top: nobody wins.
        game.level_up(rep_id(Kind::Karen, 0)).unwrap();
        game.level_up(rep_id(Kind::Karen, 0)).unwrap();
        assert_eq!(game.champion(), None);
    }
}
