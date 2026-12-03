use spacetimedb::table;

/// A representative on the guild board. Public.
#[table(accessor = rep, public)]
pub struct Rep {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    pub kind: u8,
    /// The guild it stands in, as that guild's kind code.
    pub guild: u8,
    /// 0 is the bottom.
    pub level: u8,
}
