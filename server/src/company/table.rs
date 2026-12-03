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
    /// Joined this turn, so an Intern may work it. Defaulted for the rows from before it was a column.
    #[default(false)]
    pub fresh: bool,
}
