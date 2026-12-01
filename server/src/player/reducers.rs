use spacetimedb::{ReducerContext, reducer};

use crate::player::table::{Player, player};

/// Sets the caller's display name, as `domain::name::clean` stores it, or refuses with its reason.
#[reducer]
pub fn set_name(ctx: &ReducerContext, name: String) -> Result<(), String> {
    let name = domain::name::clean(&name).map_err(|problem| problem.to_string())?;
    let Some(row) = ctx.db.player().identity().find(ctx.sender()) else {
        return Err("No player yet: connect first".to_string());
    };
    ctx.db.player().identity().update(Player { name: Some(name), ..row });
    Ok(())
}
