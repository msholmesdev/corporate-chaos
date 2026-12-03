use spacetimedb::{ReducerContext, Table, log};

use crate::access::table::{Owner, Trusted, owner, trusted};

/// Records the caller as the owner, once: `init` runs only when the database is made, so one
/// published over an older module has no owner until it is published fresh.
pub fn record_owner(ctx: &ReducerContext) {
    if ctx.db.owner().id().find(0).is_none() {
        ctx.db.owner().insert(Owner { id: 0, identity: ctx.sender() });
    }
}

/// Who is let in: the owner, with the CLI's own login, so `spacetime sql` and `spacetime call`
/// work, and who is no player; or a player signed in with their Clanker account.
pub enum Admitted {
    Owner,
    Player,
}

/// Whether the caller is let in, by `domain::access::admit` unless they are the owner.
pub fn admit(ctx: &ReducerContext) -> Result<Admitted, String> {
    let owner = ctx.db.owner().id().find(0);
    if owner.as_ref().is_some_and(|owner| owner.identity == ctx.sender()) {
        return Ok(Admitted::Owner);
    }
    let auth = ctx.sender_auth();
    let token = auth.jwt().map(|jwt| (jwt.issuer(), jwt.audience()));
    let trusted: Vec<(String, String)> = ctx.db.trusted().iter().map(|row| (row.issuer, row.audience)).collect();
    domain::access::admit(token, &trusted).map(|()| Admitted::Player)
}

/// Trusts tokens of `issuer` for `audience` too. Only the owner may.
pub fn trust(ctx: &ReducerContext, issuer: String, audience: String) -> Result<(), String> {
    let owner = ctx.db.owner().id().find(0);
    if owner.is_none_or(|owner| owner.identity != ctx.sender()) {
        return Err("Only the database's owner trusts an issuer".to_string());
    }
    if issuer.is_empty() || audience.is_empty() {
        return Err("An issuer and an audience are both named".to_string());
    }
    let had = ctx.db.trusted().iter().any(|row| row.issuer == issuer && row.audience == audience);
    if !had {
        log::info!("trusts {issuer} for {audience}");
        ctx.db.trusted().insert(Trusted { id: 0, issuer, audience });
    }
    Ok(())
}
