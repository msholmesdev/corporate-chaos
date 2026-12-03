use spacetimedb::table;

/// An employee nobody has hired: the deck. Private, and drawn from at random, so it has no order.
/// The id an employee gets here is its id for the whole game, in `resume` and `company` too.
#[table(accessor = unemployed)]
pub struct Unemployed {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    /// `domain::kind::Kind::code`.
    pub kind: u8,
}
