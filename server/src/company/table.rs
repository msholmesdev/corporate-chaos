use spacetimedb::table;

/// An employee on the table, in the company of the boss at `chair`. Public.
#[table(accessor = company, public)]
pub struct Company {
    #[primary_key]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    pub chair: u8,
    pub kind: u8,
    /// May still work this turn.
    pub ready: bool,
}
