use spacetimedb::table;

/// A line of a game's log, in the order of `id`. Public: it never names a hidden employee.
#[table(accessor = memo, public)]
pub struct Memo {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    pub text: String,
}
