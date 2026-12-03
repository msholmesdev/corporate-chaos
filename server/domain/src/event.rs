//! What happened, for everyone to read. An event never names an employee still hidden in a resume.

use crate::game::Seat;
use crate::kind::Kind;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Event {
    Management { seat: Seat, employees: u8 },
    Hr { seat: Seat, hired: u8 },
    Accounting { seat: Seat },
    Employed { seat: Seat, kind: Kind },
    /// An Intern worked `kind` from the resume. What it did is the next event.
    Coffee { seat: Seat, kind: Kind },
    GotRich { seat: Seat, hired: u8 },
    Plundered { seat: Seat, from: Seat, kind: Kind },
    Negotiated { seat: Seat, from: Seat, took: u8 },
    Robbed { seat: Seat, from: Seat, kind: Kind },
    Planted { seat: Seat, hired: u8 },
    Loophole { seat: Seat },
    LeveledUp { seat: Seat, rep: Kind, guild: Kind },
    Recruited { seat: Seat },
    Demoted { seat: Seat, rep: Kind, guild: Kind },
    Complained { seat: Seat },
    Drove { seat: Seat, rep: Kind, from: Kind, to: Kind },
    Won { seat: Seat, guild: Kind, under: u8 },
}

/// "a Farmer", "an Intern".
fn a(kind: Kind) -> String {
    let article = if kind == Kind::Intern { "an" } else { "a" };
    format!("{article} {}", kind.name())
}

/// The event as a line of the log. `names` are the bosses' names by seat.
pub fn describe(event: &Event, names: &[&str]) -> String {
    let n = |seat: &Seat| names.get(*seat as usize).copied().unwrap_or("Someone");
    match event {
        Event::Management { seat, employees } => {
            format!("{} goes to Management: {employees} at work.", n(seat))
        }
        Event::Hr { seat, hired } => format!("{} goes to H.R. and hires {hired}.", n(seat)),
        Event::Accounting { seat } => format!("{} goes to Accounting.", n(seat)),
        Event::Employed { seat, kind } => format!("{} employs {}.", n(seat), a(*kind)),
        Event::Coffee { seat, kind } => {
            format!("{}'s Intern brings coffee to {} in the resume.", n(seat), a(*kind))
        }
        Event::GotRich { seat, hired } => format!("{}'s Gold Digger gets rich quick: {hired} hired.", n(seat)),
        Event::Plundered { seat, from, kind } => {
            format!("{}'s Pirate plunders {} from {}.", n(seat), a(*kind), n(from))
        }
        Event::Negotiated { seat, from, took } => {
            format!("{}'s Politician negotiates with {}: 1 for {took}.", n(seat), n(from))
        }
        Event::Robbed { seat, from, kind } => format!("{}'s Thief robs {} of {}.", n(seat), n(from), a(*kind)),
        Event::Planted { seat, hired } => format!("{}'s Farmer plants and waters: {hired} hired.", n(seat)),
        Event::Loophole { seat } => format!("{}'s Lawyer finds a loophole.", n(seat)),
        Event::LeveledUp { seat, rep, guild } => {
            format!("{}'s Gamer levels up {} in the {} guild.", n(seat), a(*rep), guild.name())
        }
        Event::Recruited { seat } => format!("{}'s Gamer hires 1.", n(seat)),
        Event::Demoted { seat, rep, guild } => {
            format!("{}'s Karen demotes {} in the {} guild.", n(seat), a(*rep), guild.name())
        }
        Event::Complained { seat } => format!("{}'s Karen gets someone a job.", n(seat)),
        Event::Drove { seat, rep, from, to } => format!(
            "{}'s Taxi Driver drives {} from the {} guild to the {} guild.",
            n(seat),
            a(*rep),
            from.name(),
            to.name()
        ),
        Event::Won { seat, guild, under } => {
            format!("{} wins: {under} representatives answer to theirs in the {} guild.", n(seat), guild.name())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lines_name_the_bosses() {
        let names = ["Pat", "Sam"];
        let event = Event::Plundered { seat: 1, from: 0, kind: Kind::Intern };
        assert_eq!(describe(&event, &names), "Sam's Pirate plunders an Intern from Pat.");
        let event = Event::Drove { seat: 0, rep: Kind::Karen, from: Kind::Karen, to: Kind::TaxiDriver };
        assert_eq!(describe(&event, &names), "Pat's Taxi Driver drives a Karen from the Karen guild to the Taxi Driver guild.");
        assert_eq!(describe(&Event::Accounting { seat: 7 }, &names), "Someone goes to Accounting.");
    }
}
