use spacetimedb::{Identity, ViewContext, table, view};

/// An employee in a boss's hand. Private: a boss reads their own through `my_resume`, and
/// everyone reads how many a boss holds from `seat.resume`.
#[table(accessor = resume)]
pub struct Resume {
    #[primary_key]
    pub id: u64,
    #[index(btree)]
    pub game_id: u64,
    #[index(btree)]
    pub owner: Identity,
    pub chair: u8,
    pub kind: u8,
    /// Added this turn, so an Intern may work it.
    pub fresh: bool,
}

/// The caller's own hand.
#[view(accessor = my_resume, public)]
pub fn my_resume(ctx: &ViewContext) -> Vec<Resume> {
    ctx.db.resume().owner().filter(ctx.sender()).collect()
}
