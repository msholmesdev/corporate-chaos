use spacetimedb::{Identity, Timestamp, table};

/// Everyone who has connected. Public: the roster holds nothing private.
#[table(accessor = player, public)]
pub struct Player {
    #[primary_key]
    pub identity: Identity,
    /// None until the player picks one (`set_name`).
    pub name: Option<String>,
    /// Open connections: a player with two windows is online until both close.
    pub connections: u32,
    pub last_seen: Timestamp,
}
