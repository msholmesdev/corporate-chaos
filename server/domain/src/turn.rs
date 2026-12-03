//! A turn: one department, and what a boss may ask for while it lasts.
//!
//! Management readies the company and stays open until the boss ends the turn. H.R. hires and the
//! turn is over. Accounting employs and the turn ends with the last one.

use crate::event::Event;
use crate::game::{CardId, Game, Place, Seat, Step};
use crate::refusal::Refusal;
use crate::setup::{ACCOUNTING_EMPLOYS, HR_HIRES};
use crate::work::Action;

/// What a boss asks for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Intent {
    /// The three departments.
    Manage,
    Hire,
    Account,
    /// Employ this one from the resume, while there is someone to employ.
    Employ(CardId),
    /// Employ nobody more.
    StopEmploying,
    /// Work `worker`. With `intern`, that Intern of the company works `worker` from the resume.
    Work { worker: CardId, intern: Option<CardId>, action: Action },
    /// Leave Management.
    EndTurn,
}

impl Game {
    /// Plays `intent` for the boss at `seat`: all of it, or none and why not. `roll(n)` is a
    /// random number below `n`. Gives what everyone may know of it.
    pub fn play(
        &mut self,
        seat: Seat,
        intent: Intent,
        roll: &mut dyn FnMut(usize) -> usize,
    ) -> Result<Vec<Event>, Refusal> {
        if self.winner.is_some() {
            return Err(Refusal::GameOver);
        }
        if seat != self.turn {
            return Err(Refusal::NotYourTurn);
        }
        // On a copy, so a refusal halfway leaves the game as it was.
        let mut next = self.clone();
        let mut events = Vec::new();
        match intent {
            Intent::Manage => next.manage(&mut events)?,
            Intent::Hire => next.hr(roll, &mut events)?,
            Intent::Account => next.account(&mut events)?,
            Intent::Employ(card) => next.employ(card, &mut events)?,
            Intent::StopEmploying => next.stop_employing()?,
            Intent::Work { worker, intern, action } => next.work(worker, intern, action, roll, &mut events)?,
            Intent::EndTurn => match next.step {
                Step::Manage => next.end_turn(),
                Step::Choose | Step::Account => return Err(Refusal::NotManaging),
            },
        }
        if let Some((seat, guild)) = next.champion() {
            next.winner = Some(seat);
            let guild_kind = crate::board::guild(guild)?;
            events.push(Event::Won { seat, guild: guild_kind, under: next.guild_size(guild) - 1 });
        }
        *self = next;
        Ok(events)
    }

    fn choosing(&self) -> Result<(), Refusal> {
        if self.step == Step::Choose { Ok(()) } else { Err(Refusal::AlreadyChose) }
    }

    fn manage(&mut self, events: &mut Vec<Event>) -> Result<(), Refusal> {
        self.choosing()?;
        let company = Place::Company(self.turn);
        let mut employees = 0;
        for card in self.cards.iter_mut().filter(|card| card.place == company) {
            card.ready = true;
            employees += 1;
        }
        if employees == 0 {
            return Err(Refusal::EmptyCompany);
        }
        self.step = Step::Manage;
        events.push(Event::Management { seat: self.turn, employees });
        Ok(())
    }

    /// Never refused once it is your turn, so a boss with nothing always has a move.
    fn hr(&mut self, roll: &mut dyn FnMut(usize) -> usize, events: &mut Vec<Event>) -> Result<(), Refusal> {
        self.choosing()?;
        let hired = self.hire(HR_HIRES, roll);
        events.push(Event::Hr { seat: self.turn, hired });
        self.end_turn();
        Ok(())
    }

    fn account(&mut self, events: &mut Vec<Event>) -> Result<(), Refusal> {
        self.choosing()?;
        if self.count(Place::Resume(self.turn)) == 0 {
            return Err(Refusal::EmptyResume);
        }
        self.step = Step::Account;
        self.owe(ACCOUNTING_EMPLOYS);
        events.push(Event::Accounting { seat: self.turn });
        Ok(())
    }

    /// Lets the boss employ up to `count`, or as many as the resume holds.
    pub(crate) fn owe(&mut self, count: u8) {
        let resume = self.count(Place::Resume(self.turn)).min(u8::MAX as usize) as u8;
        self.employs_left = count.min(resume);
    }

    fn employ(&mut self, id: CardId, events: &mut Vec<Event>) -> Result<(), Refusal> {
        if self.employs_left == 0 {
            return Err(Refusal::NothingToEmploy);
        }
        let seat = self.turn;
        let card = self.card_mut(id)?;
        if card.place != Place::Resume(seat) {
            return Err(Refusal::NotInYourResume);
        }
        card.place = Place::Company(seat);
        card.ready = false;
        card.fresh = false;
        events.push(Event::Employed { seat, kind: card.kind });
        self.owe(self.employs_left - 1);
        self.after_employing();
        Ok(())
    }

    fn stop_employing(&mut self) -> Result<(), Refusal> {
        if self.employs_left == 0 {
            return Err(Refusal::NothingToEmploy);
        }
        self.employs_left = 0;
        self.after_employing();
        Ok(())
    }

    fn after_employing(&mut self) {
        if self.employs_left == 0 && self.step == Step::Account {
            self.end_turn();
        }
    }

    fn end_turn(&mut self) {
        for card in &mut self.cards {
            card.ready = false;
            card.fresh = false;
        }
        self.employs_left = 0;
        self.step = Step::Choose;
        self.turn = (self.turn + 1) % self.bosses.len() as Seat;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::{first, game, give};
    use crate::kind::Kind;

    #[test]
    fn only_the_boss_whose_turn_it_is_plays() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        assert_eq!(game.play(1, Intent::Hire, &mut first), Err(Refusal::NotYourTurn));
        game.winner = Some(1);
        assert_eq!(game.play(0, Intent::Hire, &mut first), Err(Refusal::GameOver));
    }

    #[test]
    fn hr_hires_three_and_passes_the_turn() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        assert_eq!(game.play(0, Intent::Hire, &mut first), Ok(vec![Event::Hr { seat: 0, hired: 3 }]));
        assert_eq!(game.count(Place::Resume(0)), 3);
        assert_eq!(game.count(Place::Unemployed), 97);
        assert_eq!((game.turn, game.step), (1, Step::Choose));
        // New in the resume only for the turn they came in.
        assert!(game.cards.iter().all(|card| !card.fresh));
    }

    #[test]
    fn hr_hires_whoever_is_left() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        for card in &mut game.cards[2..] {
            card.place = Place::Company(1);
        }
        assert_eq!(game.play(0, Intent::Hire, &mut first), Ok(vec![Event::Hr { seat: 0, hired: 2 }]));
        game.play(1, Intent::Hire, &mut first).unwrap();
        assert_eq!(game.count(Place::Resume(1)), 0);
        assert_eq!(game.turn, 0);
    }

    #[test]
    fn accounting_employs_two_and_passes_the_turn() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        assert_eq!(game.play(0, Intent::Account, &mut first), Err(Refusal::EmptyResume));
        let a = give(&mut game, Kind::Karen, Place::Resume(0));
        let b = give(&mut game, Kind::Thief, Place::Resume(0));
        let c = give(&mut game, Kind::Gamer, Place::Resume(0));
        let theirs = give(&mut game, Kind::Gamer, Place::Resume(1));
        game.play(0, Intent::Account, &mut first).unwrap();
        assert_eq!((game.step, game.employs_left), (Step::Account, 2));
        assert_eq!(game.play(0, Intent::Manage, &mut first), Err(Refusal::AlreadyChose));
        assert_eq!(game.play(0, Intent::EndTurn, &mut first), Err(Refusal::NotManaging));
        assert_eq!(game.play(0, Intent::Employ(theirs), &mut first), Err(Refusal::NotInYourResume));
        assert_eq!(
            game.play(0, Intent::Employ(a), &mut first),
            Ok(vec![Event::Employed { seat: 0, kind: Kind::Karen }])
        );
        assert_eq!(game.turn, 0);
        game.play(0, Intent::Employ(b), &mut first).unwrap();
        assert_eq!((game.turn, game.step, game.employs_left), (1, Step::Choose, 0));
        assert_eq!(game.count(Place::Company(0)), 2);
        assert_eq!(game.card(c).unwrap().place, Place::Resume(0));
    }

    #[test]
    fn accounting_ends_early_with_an_empty_resume_or_a_stop() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        let only = give(&mut game, Kind::Karen, Place::Resume(0));
        game.play(0, Intent::Account, &mut first).unwrap();
        assert_eq!(game.employs_left, 1);
        game.play(0, Intent::Employ(only), &mut first).unwrap();
        assert_eq!(game.turn, 1);

        give(&mut game, Kind::Karen, Place::Resume(1));
        game.play(1, Intent::Account, &mut first).unwrap();
        game.play(1, Intent::StopEmploying, &mut first).unwrap();
        assert_eq!((game.turn, game.count(Place::Company(1))), (0, 0));
        assert_eq!(game.play(0, Intent::StopEmploying, &mut first), Err(Refusal::NothingToEmploy));
    }

    #[test]
    fn management_readies_the_company_until_the_turn_ends() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        assert_eq!(game.play(0, Intent::Manage, &mut first), Err(Refusal::EmptyCompany));
        let mine = give(&mut game, Kind::GoldDigger, Place::Company(0));
        let theirs = give(&mut game, Kind::GoldDigger, Place::Company(1));
        assert_eq!(game.play(0, Intent::Manage, &mut first), Ok(vec![Event::Management { seat: 0, employees: 1 }]));
        assert!(game.card(mine).unwrap().ready);
        assert!(!game.card(theirs).unwrap().ready);
        assert_eq!(game.play(0, Intent::Hire, &mut first), Err(Refusal::AlreadyChose));
        game.play(0, Intent::EndTurn, &mut first).unwrap();
        assert_eq!((game.turn, game.step), (1, Step::Choose));
        assert!(!game.card(mine).unwrap().ready);
    }

    #[test]
    fn the_turn_wraps_around_the_table() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate, Kind::Karen]);
        for seat in [0, 1, 2, 0] {
            assert_eq!(game.turn, seat);
            game.play(seat, Intent::Hire, &mut first).unwrap();
        }
    }
}
