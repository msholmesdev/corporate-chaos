//! The ten employees. Each is a card in the deck, a guild on the board and a pair of representatives.

/// An employee. Tables and the browser carry it as its code, [`Kind::code`]; a guild's column on
/// the board is the code of its kind too.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Kind {
    GoldDigger,
    Pirate,
    Politician,
    Thief,
    Farmer,
    Lawyer,
    Gamer,
    Karen,
    TaxiDriver,
    Intern,
}

impl Kind {
    pub const ALL: [Kind; 10] = [
        Kind::GoldDigger,
        Kind::Pirate,
        Kind::Politician,
        Kind::Thief,
        Kind::Farmer,
        Kind::Lawyer,
        Kind::Gamer,
        Kind::Karen,
        Kind::TaxiDriver,
        Kind::Intern,
    ];

    pub const fn code(self) -> u8 {
        self as u8
    }

    pub fn from_code(code: u8) -> Option<Kind> {
        Self::ALL.get(code as usize).copied()
    }

    pub const fn name(self) -> &'static str {
        match self {
            Kind::GoldDigger => "Gold Digger",
            Kind::Pirate => "Pirate",
            Kind::Politician => "Politician",
            Kind::Thief => "Thief",
            Kind::Farmer => "Farmer",
            Kind::Lawyer => "Lawyer",
            Kind::Gamer => "Gamer",
            Kind::Karen => "Karen",
            Kind::TaxiDriver => "Taxi Driver",
            Kind::Intern => "Intern",
        }
    }

    /// A name for files and keys: the client's art is `art/KEY.png`.
    pub const fn key(self) -> &'static str {
        match self {
            Kind::GoldDigger => "gold_digger",
            Kind::Pirate => "pirate",
            Kind::Politician => "politician",
            Kind::Thief => "thief",
            Kind::Farmer => "farmer",
            Kind::Lawyer => "lawyer",
            Kind::Gamer => "gamer",
            Kind::Karen => "karen",
            Kind::TaxiDriver => "taxi",
            Kind::Intern => "intern",
        }
    }

    /// What its work is called.
    pub const fn ability(self) -> &'static str {
        match self {
            Kind::GoldDigger => "Get rich quick",
            Kind::Pirate => "Plunder",
            Kind::Politician => "Negotiate",
            Kind::Thief => "Rob",
            Kind::Farmer => "Plant and water",
            Kind::Lawyer => "Loophole",
            Kind::Gamer => "Level up",
            Kind::Karen => "Demote",
            Kind::TaxiDriver => "Drive",
            Kind::Intern => "Bring coffee",
        }
    }

    /// Its work in a few words, for the face of a small card. [`Kind::text`] is the whole of it.
    pub const fn brief(self) -> &'static str {
        match self {
            Kind::GoldDigger => "Hire 2",
            Kind::Pirate => "Steal 1 from a company",
            Kind::Politician => "Trade 1 for 2 from a resume",
            Kind::Thief => "Steal 1 from a resume and employ it",
            Kind::Farmer => "Hire 1, then employ 1",
            Kind::Lawyer => "Employ 2",
            Kind::Gamer => "A rep up 1, or hire 1",
            Kind::Karen => "A rep down 1, or employ 1",
            Kind::TaxiDriver => "Move a guild's lowest rep",
            Kind::Intern => "Work someone employed this turn",
        }
    }

    /// What its work does, as the card says it.
    pub const fn text(self) -> &'static str {
        match self {
            Kind::GoldDigger => "Hire 2 employees from the unemployed.",
            Kind::Pirate => "Steal 1 employee from another company into your resume. Not a Pirate.",
            Kind::Politician => "Trade 1 employee from your resume for 2 at random from another resume.",
            Kind::Thief => "Steal 1 employee at random from another resume and employ them.",
            Kind::Farmer => "Hire 1 employee, then employ 1 employee.",
            Kind::Lawyer => "Employ 2 employees from your resume.",
            Kind::Gamer => "Move a representative up 1 level in their guild, or hire 1 employee.",
            Kind::Karen => "Move a representative down 1 level in their guild, or employ 1 employee.",
            Kind::TaxiDriver => "Transfer the lowest representative of a guild to the bottom of another guild.",
            Kind::Intern => "Work an employee added to your company this turn.",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_round_trip() {
        for (index, kind) in Kind::ALL.into_iter().enumerate() {
            assert_eq!(kind.code() as usize, index);
            assert_eq!(Kind::from_code(kind.code()), Some(kind));
        }
        assert_eq!(Kind::from_code(10), None);
    }

    #[test]
    fn a_brief_fits_a_small_card() {
        for kind in Kind::ALL {
            assert!(!kind.brief().is_empty());
            assert!(kind.brief().len() <= 36, "{}'s brief is long", kind.name());
        }
    }

    #[test]
    fn keys_are_distinct() {
        for a in Kind::ALL {
            assert_eq!(Kind::ALL.iter().filter(|b| b.key() == a.key()).count(), 1);
        }
    }
}
