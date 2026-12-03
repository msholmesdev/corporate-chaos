//! Why the game says no. The module sends the words to the player who asked.

use std::fmt;

use crate::setup::{MAX_BOSSES, MIN_BOSSES, WIN_TARGET_MAX, WIN_TARGET_MIN};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    // The turn.
    GameOver,
    NotYourTurn,
    AlreadyChose,
    EmptyCompany,
    EmptyResume,
    NothingToEmploy,
    EmployFirst,
    NotManaging,
    // An employee.
    NoSuchEmployee,
    NotInYourCompany,
    NotInYourResume,
    AlreadyWorked,
    WrongWork,
    CoffeeForWhom,
    NotAnIntern,
    NotNew,
    InternForIntern,
    NobodyUnemployed,
    // Another boss.
    NoSuchBoss,
    Yourself,
    TheirResumeEmpty,
    NotInACompany,
    PirateCrew,
    // The board.
    NoSuchRepresentative,
    AlreadyTop,
    AlreadyBottom,
    NoSuchGuild,
    SameGuild,
    EmptyGuild,
    // The lobby.
    TooFewBosses,
    TooManyBosses,
    NotEveryonePicked,
    Taken,
    WinTarget,
}

impl fmt::Display for Refusal {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let words = match self {
            Refusal::GameOver => "The game is over",
            Refusal::NotYourTurn => "It isn't your turn",
            Refusal::AlreadyChose => "You already picked a department this turn",
            Refusal::EmptyCompany => "Your company has nobody to manage",
            Refusal::EmptyResume => "Your resume is empty",
            Refusal::NothingToEmploy => "You have nobody to employ right now",
            Refusal::EmployFirst => "Finish employing first",
            Refusal::NotManaging => "Only Management puts employees to work",
            Refusal::NoSuchEmployee => "No such employee",
            Refusal::NotInYourCompany => "That employee isn't in your company",
            Refusal::NotInYourResume => "That employee isn't in your resume",
            Refusal::AlreadyWorked => "That employee can't work this turn",
            Refusal::WrongWork => "That isn't this employee's work",
            Refusal::CoffeeForWhom => "An Intern brings coffee to someone new to your company",
            Refusal::NotAnIntern => "Only an Intern brings coffee",
            Refusal::NotNew => "An Intern only serves an employee added to your company this turn",
            Refusal::InternForIntern => "An Intern doesn't bring coffee to an Intern",
            Refusal::NobodyUnemployed => "Nobody is unemployed",
            Refusal::NoSuchBoss => "No such boss",
            Refusal::Yourself => "Pick another boss, not yourself",
            Refusal::TheirResumeEmpty => "Their resume is empty",
            Refusal::NotInACompany => "That employee isn't in another company",
            Refusal::PirateCrew => "A Pirate can't steal a Pirate",
            Refusal::NoSuchRepresentative => "No such representative",
            Refusal::AlreadyTop => "That representative already leads the guild",
            Refusal::AlreadyBottom => "That representative is already at the bottom",
            Refusal::NoSuchGuild => "No such guild",
            Refusal::SameGuild => "Drive to a different guild",
            Refusal::EmptyGuild => "That guild has nobody to drive",
            Refusal::TooFewBosses => return write!(f, "A game needs at least {MIN_BOSSES} bosses"),
            Refusal::TooManyBosses => return write!(f, "A game has at most {MAX_BOSSES} bosses"),
            Refusal::NotEveryonePicked => "Every boss picks their representatives first",
            Refusal::Taken => "Another boss has those representatives",
            Refusal::WinTarget => {
                return write!(f, "The game is won with {WIN_TARGET_MIN} to {WIN_TARGET_MAX} representatives under yours");
            }
        };
        f.write_str(words)
    }
}
