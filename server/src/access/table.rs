use spacetimedb::{Identity, table};

/// The database's owner: whoever published it first, as `init` saw them. Private.
#[table(accessor = owner)]
pub struct Owner {
    #[primary_key]
    pub id: u8,
    pub identity: Identity,
}

/// An issuer and audience the owner trusts beside SpacetimeAuth's, such as the Clanker engine's
/// test issuer on a local server. Private: a client never sees it.
#[table(accessor = trusted)]
pub struct Trusted {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    pub issuer: String,
    pub audience: String,
}
