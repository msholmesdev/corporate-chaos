//! Work: what each employee does when Management puts it to work.

use crate::board::guild;
use crate::event::Event;
use crate::game::{CardId, Game, Place, RepId, Seat, Step};
use crate::kind::Kind;
use crate::refusal::Refusal;

/// One employee's work, with what the boss chose for it. The Intern has none of its own: it works
/// another's, and is named beside the action ([`crate::turn::Intent::Work`]).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    /// Gold Digger: hire 2.
    GetRichQuick,
    /// Pirate: this employee of another company comes to your resume.
    Plunder { card: CardId },
    /// Politician: `give` from your resume goes to `from`, and 2 of theirs at random come to yours.
    Negotiate { give: CardId, from: Seat },
    /// Thief: 1 at random from `from`'s resume joins your company.
    Rob { from: Seat },
    /// Farmer: hire 1, then employ 1.
    PlantAndWater,
    /// Lawyer: employ 2.
    Loophole,
    /// Gamer: a representative up a level, or hire 1.
    LevelUp { rep: RepId },
    Recruit,
    /// Karen: a representative down a level, or employ 1.
    Demote { rep: RepId },
    Complain,
    /// Taxi Driver: the lowest of guild `from` to the bottom of guild `to`.
    Drive { from: u8, to: u8 },
}

impl Action {
    /// Whose work it is.
    pub const fn kind(self) -> Kind {
        match self {
            Action::GetRichQuick => Kind::GoldDigger,
            Action::Plunder { .. } => Kind::Pirate,
            Action::Negotiate { .. } => Kind::Politician,
            Action::Rob { .. } => Kind::Thief,
            Action::PlantAndWater => Kind::Farmer,
            Action::Loophole => Kind::Lawyer,
            Action::LevelUp { .. } | Action::Recruit => Kind::Gamer,
            Action::Demote { .. } | Action::Complain => Kind::Karen,
            Action::Drive { .. } => Kind::TaxiDriver,
        }
    }
}

/// Whether a Pirate may take an employee of this kind from a company.
pub const fn plunderable(kind: Kind) -> bool {
    !matches!(kind, Kind::Pirate)
}

impl Game {
    pub(crate) fn work(
        &mut self,
        worker: CardId,
        intern: Option<CardId>,
        action: Action,
        roll: &mut dyn FnMut(usize) -> usize,
        events: &mut Vec<Event>,
    ) -> Result<(), Refusal> {
        if self.step != Step::Manage {
            return Err(Refusal::NotManaging);
        }
        if self.employs_left > 0 {
            return Err(Refusal::EmployFirst);
        }
        let kind = match intern {
            None => self.clock_in(worker)?,
            Some(intern) => self.bring_coffee(intern, worker, events)?,
        };
        if action.kind() != kind {
            return Err(Refusal::WrongWork);
        }
        self.act(action, roll, events)
    }

    /// Spends a ready employee of the company, and gives its kind.
    fn clock_in(&mut self, id: CardId) -> Result<Kind, Refusal> {
        let seat = self.turn;
        let card = self.card_mut(id)?;
        if card.place != Place::Company(seat) {
            return Err(Refusal::NotInYourCompany);
        }
        if !card.ready {
            return Err(Refusal::AlreadyWorked);
        }
        if card.kind == Kind::Intern {
            return Err(Refusal::CoffeeForWhom);
        }
        card.ready = false;
        Ok(card.kind)
    }

    /// Spends a ready Intern on an employee new to the company, and gives that one's kind.
    fn bring_coffee(&mut self, intern: CardId, worker: CardId, events: &mut Vec<Event>) -> Result<Kind, Refusal> {
        let seat = self.turn;
        let card = self.card_mut(intern)?;
        if card.place != Place::Company(seat) {
            return Err(Refusal::NotInYourCompany);
        }
        if card.kind != Kind::Intern {
            return Err(Refusal::NotAnIntern);
        }
        if !card.ready {
            return Err(Refusal::AlreadyWorked);
        }
        card.ready = false;

        let card = self.card_mut(worker)?;
        if card.place != Place::Company(seat) {
            return Err(Refusal::NotInYourCompany);
        }
        if !card.fresh {
            return Err(Refusal::NotNew);
        }
        if card.kind == Kind::Intern {
            return Err(Refusal::InternForIntern);
        }
        card.fresh = false;
        events.push(Event::Coffee { seat, kind: card.kind });
        Ok(card.kind)
    }

    fn act(
        &mut self,
        action: Action,
        roll: &mut dyn FnMut(usize) -> usize,
        events: &mut Vec<Event>,
    ) -> Result<(), Refusal> {
        let seat = self.turn;
        let resume = Place::Resume(seat);
        match action {
            Action::GetRichQuick => {
                let hired = self.hire_some(2, roll)?;
                events.push(Event::GotRich { seat, hired });
            }
            Action::Plunder { card } => {
                let card = self.card_mut(card)?;
                match card.place {
                    Place::Company(owner) if owner != seat => {
                        if !plunderable(card.kind) {
                            return Err(Refusal::PirateCrew);
                        }
                        card.place = resume;
                        card.ready = false;
                        card.fresh = true;
                        events.push(Event::Plundered { seat, from: owner, kind: card.kind });
                    }
                    _ => return Err(Refusal::NotInACompany),
                }
            }
            Action::Negotiate { give, from } => {
                let from = self.other(from)?;
                if self.card(give)?.place != resume {
                    return Err(Refusal::NotInYourResume);
                }
                // Taken before the gift arrives, so it can't come straight back.
                let mut took = 0;
                while took < 2 {
                    let Some(index) = self.random(Place::Resume(from), roll) else { break };
                    self.cards[index].place = resume;
                    self.cards[index].fresh = true;
                    took += 1;
                }
                if took == 0 {
                    return Err(Refusal::TheirResumeEmpty);
                }
                let gift = self.card_mut(give)?;
                gift.place = Place::Resume(from);
                gift.fresh = false;
                events.push(Event::Negotiated { seat, from, took });
            }
            Action::Rob { from } => {
                let from = self.other(from)?;
                let index = self.random(Place::Resume(from), roll).ok_or(Refusal::TheirResumeEmpty)?;
                let card = &mut self.cards[index];
                card.place = Place::Company(seat);
                card.ready = false;
                card.fresh = true;
                events.push(Event::Robbed { seat, from, kind: card.kind });
            }
            Action::PlantAndWater => {
                let hired = self.hire(1, roll);
                if hired == 0 && self.count(resume) == 0 {
                    return Err(Refusal::NobodyUnemployed);
                }
                self.owe(1);
                events.push(Event::Planted { seat, hired });
            }
            Action::Loophole => {
                self.owe_some(2)?;
                events.push(Event::Loophole { seat });
            }
            Action::LevelUp { rep } => {
                let rep = self.level_up(rep)?;
                events.push(Event::LeveledUp { seat, rep: rep.kind, guild: guild(rep.guild)? });
            }
            Action::Recruit => {
                self.hire_some(1, roll)?;
                events.push(Event::Recruited { seat });
            }
            Action::Demote { rep } => {
                let rep = self.demote(rep)?;
                events.push(Event::Demoted { seat, rep: rep.kind, guild: guild(rep.guild)? });
            }
            Action::Complain => {
                self.owe_some(1)?;
                events.push(Event::Complained { seat });
            }
            Action::Drive { from, to } => {
                let rep = self.drive(from, to)?;
                events.push(Event::Drove { seat, rep, from: guild(from)?, to: guild(to)? });
            }
        }
        Ok(())
    }

    /// Hires up to `count`, refusing if there is nobody to hire.
    fn hire_some(&mut self, count: u8, roll: &mut dyn FnMut(usize) -> usize) -> Result<u8, Refusal> {
        match self.hire(count, roll) {
            0 => Err(Refusal::NobodyUnemployed),
            hired => Ok(hired),
        }
    }

    /// Lets the boss employ up to `count`, refusing if the resume is empty.
    fn owe_some(&mut self, count: u8) -> Result<(), Refusal> {
        self.owe(count);
        if self.employs_left == 0 { Err(Refusal::EmptyResume) } else { Ok(()) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::{first, game, give, rep_id};
    use crate::turn::Intent;

    /// Two bosses, seat 0 in Management with one ready `kind`. Gives the game and that employee.
    fn managing(kind: Kind) -> (Game, CardId) {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        let worker = give(&mut game, kind, Place::Company(0));
        game.play(0, Intent::Manage, &mut first).unwrap();
        (game, worker)
    }

    fn work(game: &mut Game, worker: CardId, action: Action) -> Result<Vec<Event>, Refusal> {
        game.play(0, Intent::Work { worker, intern: None, action }, &mut first)
    }

    #[test]
    fn an_employee_works_once_a_turn_and_only_its_own_work() {
        let (mut game, digger) = managing(Kind::GoldDigger);
        assert_eq!(work(&mut game, digger, Action::Loophole), Err(Refusal::WrongWork));
        assert_eq!(work(&mut game, digger, Action::GetRichQuick), Ok(vec![Event::GotRich { seat: 0, hired: 2 }]));
        assert_eq!(game.count(Place::Resume(0)), 2);
        assert_eq!(work(&mut game, digger, Action::GetRichQuick), Err(Refusal::AlreadyWorked));
        assert_eq!(work(&mut game, 12345, Action::GetRichQuick), Err(Refusal::NoSuchEmployee));
    }

    #[test]
    fn work_waits_for_management() {
        let mut game = game(&[Kind::Farmer, Kind::Pirate]);
        let digger = give(&mut game, Kind::GoldDigger, Place::Company(0));
        assert_eq!(work(&mut game, digger, Action::GetRichQuick), Err(Refusal::NotManaging));
    }

    #[test]
    fn someone_employed_this_turn_does_not_work_this_turn() {
        let (mut game, lawyer) = managing(Kind::Lawyer);
        let digger = give(&mut game, Kind::GoldDigger, Place::Resume(0));
        work(&mut game, lawyer, Action::Loophole).unwrap();
        assert_eq!(game.employs_left, 1);
        game.play(0, Intent::Employ(digger), &mut first).unwrap();
        assert_eq!(work(&mut game, digger, Action::GetRichQuick), Err(Refusal::AlreadyWorked));
        // Management stays open after employing: only Accounting ends with it.
        assert_eq!((game.turn, game.step), (0, Step::Manage));
    }

    #[test]
    fn a_pirate_plunders_a_company_but_not_a_pirate() {
        let (mut game, pirate) = managing(Kind::Pirate);
        let theirs = give(&mut game, Kind::Karen, Place::Company(1));
        let their_pirate = give(&mut game, Kind::Pirate, Place::Company(1));
        let hidden = give(&mut game, Kind::Karen, Place::Resume(1));
        assert_eq!(work(&mut game, pirate, Action::Plunder { card: their_pirate }), Err(Refusal::PirateCrew));
        assert_eq!(work(&mut game, pirate, Action::Plunder { card: hidden }), Err(Refusal::NotInACompany));
        assert_eq!(work(&mut game, pirate, Action::Plunder { card: pirate }), Err(Refusal::NotInACompany));
        // A refusal spends nothing.
        assert!(game.card(pirate).unwrap().ready);
        assert_eq!(
            work(&mut game, pirate, Action::Plunder { card: theirs }),
            Ok(vec![Event::Plundered { seat: 0, from: 1, kind: Kind::Karen }])
        );
        let card = game.card(theirs).unwrap();
        assert_eq!((card.place, card.fresh), (Place::Resume(0), true));
    }

    #[test]
    fn a_politician_trades_one_for_two() {
        let (mut game, politician) = managing(Kind::Politician);
        let gift = give(&mut game, Kind::Intern, Place::Resume(0));
        assert_eq!(
            work(&mut game, politician, Action::Negotiate { give: gift, from: 1 }),
            Err(Refusal::TheirResumeEmpty)
        );
        assert_eq!(work(&mut game, politician, Action::Negotiate { give: gift, from: 0 }), Err(Refusal::Yourself));
        assert_eq!(work(&mut game, politician, Action::Negotiate { give: gift, from: 2 }), Err(Refusal::NoSuchBoss));
        let a = give(&mut game, Kind::Karen, Place::Resume(1));
        let b = give(&mut game, Kind::Thief, Place::Resume(1));
        let c = give(&mut game, Kind::Gamer, Place::Resume(1));
        assert_eq!(
            work(&mut game, politician, Action::Negotiate { give: politician, from: 1 }),
            Err(Refusal::NotInYourResume)
        );
        assert_eq!(
            work(&mut game, politician, Action::Negotiate { give: gift, from: 1 }),
            Ok(vec![Event::Negotiated { seat: 0, from: 1, took: 2 }])
        );
        assert_eq!(game.card(gift).unwrap().place, Place::Resume(1));
        // The fixture's roll takes the first in the deck's order: the Thief, then the Gamer.
        assert_eq!(game.card(a).unwrap().place, Place::Resume(1));
        assert_eq!(game.card(b).unwrap().place, Place::Resume(0));
        assert_eq!(game.card(c).unwrap().place, Place::Resume(0));
        assert!(game.card(b).unwrap().fresh && !game.card(gift).unwrap().fresh);
    }

    #[test]
    fn a_politician_takes_the_one_there_is() {
        let (mut game, politician) = managing(Kind::Politician);
        let gift = give(&mut game, Kind::Intern, Place::Resume(0));
        give(&mut game, Kind::Karen, Place::Resume(1));
        let events = work(&mut game, politician, Action::Negotiate { give: gift, from: 1 });
        assert_eq!(events, Ok(vec![Event::Negotiated { seat: 0, from: 1, took: 1 }]));
        assert_eq!((game.count(Place::Resume(0)), game.count(Place::Resume(1))), (1, 1));
    }

    #[test]
    fn a_thief_robs_a_resume_into_the_company() {
        let (mut game, thief) = managing(Kind::Thief);
        assert_eq!(work(&mut game, thief, Action::Rob { from: 1 }), Err(Refusal::TheirResumeEmpty));
        let loot = give(&mut game, Kind::Lawyer, Place::Resume(1));
        assert_eq!(
            work(&mut game, thief, Action::Rob { from: 1 }),
            Ok(vec![Event::Robbed { seat: 0, from: 1, kind: Kind::Lawyer }])
        );
        let card = game.card(loot).unwrap();
        assert_eq!((card.place, card.ready, card.fresh), (Place::Company(0), false, true));
    }

    #[test]
    fn a_farmer_hires_then_employs() {
        let (mut game, farmer) = managing(Kind::Farmer);
        assert_eq!(work(&mut game, farmer, Action::PlantAndWater), Ok(vec![Event::Planted { seat: 0, hired: 1 }]));
        assert_eq!((game.count(Place::Resume(0)), game.employs_left), (1, 1));
        let other = give(&mut game, Kind::GoldDigger, Place::Company(0));
        game.card_mut(other).unwrap().ready = true;
        assert_eq!(work(&mut game, other, Action::GetRichQuick), Err(Refusal::EmployFirst));
        assert_eq!(game.play(0, Intent::EndTurn, &mut first), Ok(vec![]));
        assert_eq!(game.employs_left, 0);
    }

    #[test]
    fn a_lawyer_employs_two_or_the_one_there_is() {
        let (mut game, lawyer) = managing(Kind::Lawyer);
        assert_eq!(work(&mut game, lawyer, Action::Loophole), Err(Refusal::EmptyResume));
        let only = give(&mut game, Kind::Karen, Place::Resume(0));
        work(&mut game, lawyer, Action::Loophole).unwrap();
        assert_eq!(game.employs_left, 1);
        game.play(0, Intent::Employ(only), &mut first).unwrap();
        assert_eq!((game.employs_left, game.count(Place::Company(0))), (0, 2));
    }

    #[test]
    fn a_gamer_levels_up_or_hires() {
        let (mut game, gamer) = managing(Kind::Gamer);
        let low = rep_id(Kind::Farmer, 0);
        assert_eq!(work(&mut game, gamer, Action::LevelUp { rep: rep_id(Kind::Farmer, 1) }), Err(Refusal::AlreadyTop));
        assert_eq!(
            work(&mut game, gamer, Action::LevelUp { rep: low }),
            Ok(vec![Event::LeveledUp { seat: 0, rep: Kind::Farmer, guild: Kind::Farmer }])
        );
        assert_eq!(game.reps.iter().find(|rep| rep.id == low).unwrap().level, 1);

        let (mut game, gamer) = managing(Kind::Gamer);
        assert_eq!(work(&mut game, gamer, Action::Recruit), Ok(vec![Event::Recruited { seat: 0 }]));
        assert_eq!(game.count(Place::Resume(0)), 1);
    }

    #[test]
    fn a_karen_demotes_or_employs() {
        let (mut game, karen) = managing(Kind::Karen);
        let high = rep_id(Kind::Pirate, 1);
        assert_eq!(
            work(&mut game, karen, Action::Demote { rep: high }),
            Ok(vec![Event::Demoted { seat: 0, rep: Kind::Pirate, guild: Kind::Pirate }])
        );
        assert_eq!(game.reps.iter().find(|rep| rep.id == high).unwrap().level, 0);

        let (mut game, karen) = managing(Kind::Karen);
        assert_eq!(work(&mut game, karen, Action::Complain), Err(Refusal::EmptyResume));
        give(&mut game, Kind::Thief, Place::Resume(0));
        assert_eq!(work(&mut game, karen, Action::Complain), Ok(vec![Event::Complained { seat: 0 }]));
        assert_eq!(game.employs_left, 1);
    }

    #[test]
    fn a_taxi_driver_can_drive_a_boss_to_the_win() {
        let (mut game, taxi) = managing(Kind::TaxiDriver);
        game.win_target = 3;
        let second = give(&mut game, Kind::TaxiDriver, Place::Company(0));
        game.card_mut(second).unwrap().ready = true;
        let drive = Action::Drive { from: Kind::Karen.code(), to: Kind::Farmer.code() };
        assert_eq!(
            work(&mut game, taxi, drive),
            Ok(vec![Event::Drove { seat: 0, rep: Kind::Karen, from: Kind::Karen, to: Kind::Farmer }])
        );
        assert_eq!(game.winner, None);
        let events = work(&mut game, second, drive).unwrap();
        assert_eq!(events[1], Event::Won { seat: 0, guild: Kind::Farmer, under: 3 });
        assert_eq!(game.winner, Some(0));
        assert_eq!(game.play(0, Intent::EndTurn, &mut first), Err(Refusal::GameOver));
    }

    #[test]
    fn an_intern_works_someone_new_to_the_company() {
        let (mut game, intern) = managing(Kind::Intern);
        let lawyer = give(&mut game, Kind::Lawyer, Place::Company(0));
        game.card_mut(lawyer).unwrap().ready = true;
        let new = give(&mut game, Kind::GoldDigger, Place::Resume(0));
        let coffee = |game: &mut Game, intern, worker| {
            game.play(0, Intent::Work { worker, intern: Some(intern), action: Action::GetRichQuick }, &mut first)
        };
        assert_eq!(work(&mut game, intern, Action::GetRichQuick), Err(Refusal::CoffeeForWhom));
        assert_eq!(coffee(&mut game, intern, new), Err(Refusal::NotInYourCompany));
        assert_eq!(coffee(&mut game, intern, lawyer), Err(Refusal::NotNew));
        assert_eq!(coffee(&mut game, lawyer, new), Err(Refusal::NotAnIntern));

        work(&mut game, lawyer, Action::Loophole).unwrap();
        game.play(0, Intent::Employ(new), &mut first).unwrap();
        assert_eq!(work(&mut game, new, Action::GetRichQuick), Err(Refusal::AlreadyWorked));
        assert_eq!(
            coffee(&mut game, intern, new),
            Ok(vec![Event::Coffee { seat: 0, kind: Kind::GoldDigger }, Event::GotRich { seat: 0, hired: 2 }])
        );
        // It stays in the company, still waiting for its own Management, and has had its coffee.
        let card = game.card(new).unwrap();
        assert_eq!((card.place, card.ready, card.fresh), (Place::Company(0), false, false));
        assert!(!game.card(intern).unwrap().ready);
        assert_eq!(coffee(&mut game, intern, new), Err(Refusal::AlreadyWorked));
    }

    #[test]
    fn an_intern_does_not_serve_an_intern() {
        let (mut game, intern) = managing(Kind::Intern);
        let other = give(&mut game, Kind::Intern, Place::Company(0));
        game.card_mut(other).unwrap().fresh = true;
        let intent = Intent::Work { worker: other, intern: Some(intern), action: Action::GetRichQuick };
        assert_eq!(game.play(0, intent, &mut first), Err(Refusal::InternForIntern));
    }
}
