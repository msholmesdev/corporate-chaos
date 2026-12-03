use spacetimedb::{Identity, table};

/// A boss at a game's table. Public. A player sits at one table at a time.
#[table(accessor = seat, public)]
#[derive(Clone)]
pub struct Seat {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    #[unique]
    pub identity: Identity,
    /// In the lobby, the order they sat down in. Once the game starts, their place in the turn
    /// order from 0: `domain`'s seat.
    pub chair: u8,
    /// The kind whose representatives are theirs, once picked.
    pub kind: Option<u8>,
    /// How many employees are in their resume: the hand is private, its size isn't.
    pub resume: u32,
}
