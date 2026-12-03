use spacetimedb::{ReducerContext, reducer};

/// Trusts tokens of `issuer` for `audience` too, such as the Clanker engine's test issuer on a
/// local server: `spacetime call --server local corporate-chaos trust http://127.0.0.1:8765
/// clanker-test`. Only the owner may.
#[reducer]
pub fn trust(ctx: &ReducerContext, issuer: String, audience: String) -> Result<(), String> {
    crate::access::helpers::trust(ctx, issuer, audience)
}
