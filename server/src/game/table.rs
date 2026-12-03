use spacetimedb::{Identity, SpacetimeType, Timestamp, table};

#[derive(SpacetimeType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    /// Bosses sit down and pick their representatives.
    Lobby,
    Playing,
    /// Won, or a boss walked out. The table stays until the last boss leaves it.
    Over,
}

/// `domain::game::Step`: where the boss whose turn it is stands in it.
#[derive(SpacetimeType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum Step {
    Choose,
    Manage,
    Account,
}

/// A table of bosses, from its lobby to its end. Public.
#[table(accessor = game, public)]
pub struct Game {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    pub name: String,
    pub host: Identity,
    pub phase: Phase,
    /// Representatives under one of yours, at the top of a guild, that win.
    pub win_target: u8,
    /// The chair whose turn it is.
    pub turn: u8,
    pub step: Step,
    /// Employees that boss may still employ before anything else.
    pub employs_left: u8,
    /// The chair that won.
    pub winner: Option<u8>,
    /// How many employees are still unemployed.
    pub unemployed: u32,
    pub created: Timestamp,
}
