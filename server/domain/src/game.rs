//! A game in play: who the bosses are, where every employee is, the guild board and whose turn it is.

use crate::kind::Kind;
use crate::refusal::Refusal;

/// Ids are the module's row ids. The rules only compare them.
pub type CardId = u64;
pub type RepId = u64;
/// A boss's place in the turn order, from 0.
pub type Seat = u8;

/// Where an employee is.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Place {
    /// The deck. Drawn from at random, so it has no order.
    Unemployed,
    /// A boss's hand, which only they see.
    Resume(Seat),
    /// A boss's employees on the table, which everyone sees.
    Company(Seat),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Card {
    pub id: CardId,
    pub kind: Kind,
    pub place: Place,
    /// In a company: may still work this turn. Set by Management, cleared by working.
    pub ready: bool,
    /// Came to where it is this turn. In a company, an Intern may work it: cleared once one has.
    pub fresh: bool,
}

/// A representative on the guild board.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Rep {
    pub id: RepId,
    pub kind: Kind,
    /// The guild it stands in, as that guild's kind code: it starts in its own and a Taxi Driver moves it.
    pub guild: u8,
    /// 0 is the bottom. The levels of a guild are 0, 1, 2… with no gap.
    pub level: u8,
}

/// Where the boss whose turn it is stands in it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Step {
    /// Picking a department. H.R. is done as it is picked, so it is never a step.
    Choose,
    /// Management: working employees until the boss ends the turn.
    Manage,
    /// Accounting: employing, and the turn ends with the last one.
    Account,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Game {
    /// Each boss's representatives, by seat.
    pub bosses: Vec<Kind>,
    pub cards: Vec<Card>,
    pub reps: Vec<Rep>,
    pub turn: Seat,
    pub step: Step,
    /// Employees the boss may still employ from their resume before anything else.
    pub employs_left: u8,
    /// How many representatives under one of yours, at the top of a guild, wins.
    pub win_target: u8,
    pub winner: Option<Seat>,
}

impl Game {
    pub fn count(&self, place: Place) -> usize {
        self.cards.iter().filter(|card| card.place == place).count()
    }

    pub(crate) fn card(&self, id: CardId) -> Result<&Card, Refusal> {
        self.cards.iter().find(|card| card.id == id).ok_or(Refusal::NoSuchEmployee)
    }

    pub(crate) fn card_mut(&mut self, id: CardId) -> Result<&mut Card, Refusal> {
        self.cards.iter_mut().find(|card| card.id == id).ok_or(Refusal::NoSuchEmployee)
    }

    /// Another boss, as a target.
    pub(crate) fn other(&self, seat: Seat) -> Result<Seat, Refusal> {
        if seat as usize >= self.bosses.len() {
            Err(Refusal::NoSuchBoss)
        } else if seat == self.turn {
            Err(Refusal::Yourself)
        } else {
            Ok(seat)
        }
    }

    /// Up to `count` employees at random from the unemployed into the resume of the boss whose
    /// turn it is. Says how many there were to hire.
    pub(crate) fn hire(&mut self, count: u8, roll: &mut dyn FnMut(usize) -> usize) -> u8 {
        let seat = self.turn;
        let mut hired = 0;
        while hired < count {
            let Some(index) = self.random(Place::Unemployed, roll) else { break };
            let card = &mut self.cards[index];
            card.place = Place::Resume(seat);
            card.fresh = true;
            hired += 1;
        }
        hired
    }

    /// The index of a card at random from a place, or nothing if the place is empty.
    pub(crate) fn random(&self, place: Place, roll: &mut dyn FnMut(usize) -> usize) -> Option<usize> {
        let there: Vec<usize> = (0..self.cards.len()).filter(|&index| self.cards[index].place == place).collect();
        if there.is_empty() {
            return None;
        }
        // A roll out of range is the caller's bug, not a reason to take the module down.
        Some(there[roll(there.len()) % there.len()])
    }
}
