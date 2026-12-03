//! Corporate Chaos: the SpacetimeDB module (crate root). Wiring only: the lifecycle reducers
//! and one `pub mod` per table; each table's reducers and helpers sit in its folder. Rules
//! live in `domain`, which the browser runs too.
//!
//! A game is its `game` row, a `seat` a boss, the board's `rep` rows and its employees, each a
//! row of the table for where it is: `unemployed` (the deck, private), `resume` (a hand, private,
//! shown to its owner by the `my_resume` view) or `company` (on the table, public).
//!
//! Only a player signed in with their Clanker account connects (`access`): an identity is the
//! same in the browser, on the desktop and in the Clanker hub.

use spacetimedb::{ReducerContext, log, reducer};

pub mod access;
pub mod company;
pub mod game;
pub mod memo;
pub mod player;
pub mod rep;
pub mod resume;
pub mod seat;
pub mod unemployed;

/// Records the publisher as the database's owner.
#[reducer(init)]
pub fn init(ctx: &ReducerContext) {
    access::helpers::record_owner(ctx);
}

/// Lets in a player signed in with their Clanker account, or refuses with why, which the
/// module's log keeps; then makes the caller's player row on their first connection, and counts
/// this one. The owner is let in too, and is no player.
#[reducer(client_connected)]
pub fn client_connected(ctx: &ReducerContext) -> Result<(), String> {
    match access::helpers::admit(ctx) {
        Ok(access::helpers::Admitted::Player) => player::helpers::connect(ctx),
        Ok(access::helpers::Admitted::Owner) => {}
        Err(why) => {
            log::info!("refused {}: {why}", ctx.sender());
            return Err(why);
        }
    }
    Ok(())
}

/// Counts the connection closed, and notes when.
#[reducer(client_disconnected)]
pub fn client_disconnected(ctx: &ReducerContext) {
    player::helpers::disconnect(ctx);
}
