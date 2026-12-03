//! Who may connect: a player signed in with their Clanker account, the one sign-in of every
//! Clanker game and of the hub. It is the rule of the Clanker engine's lockstep module and hub
//! (`clanker-engine`, `crates/net/module` and `crates/net/hub`), kept the same here.
//!
//! A token is SpacetimeAuth's for the Clanker client, or of an issuer and audience the database's
//! owner has trusted, such as the engine's test issuer on a local server. SpacetimeDB checks a
//! token's signature and its end before the module sees it; the module checks who it is from.

/// SpacetimeAuth's issuer, one for every project of it.
pub const ISSUER: &str = "https://auth.spacetimedb.com/oidc";

/// The Clanker project's clients, the `aud` of a player's token. They are public. SpacetimeAuth
/// has one issuer for every project, so the audience is what ties a token to the project.
pub const CLIENTS: &[&str] = &["client_0357RM5IWUVSW75AnmJSFB"];

/// The engine's test issuer and its audience, which a database on a local server is told to
/// trust with `trust`. Never trusted unless the owner says so.
pub const TEST_ISSUER: &str = "http://127.0.0.1:8765";
pub const TEST_AUDIENCE: &str = "clanker-test";

/// Whether a connection whose token is of `issuer` for `audience` is let in, given the pairs the
/// owner trusts beside SpacetimeAuth's; or why not, for the module's log. `None` is no token.
pub fn admit(token: Option<(&str, &[String])>, trusted: &[(String, String)]) -> Result<(), String> {
    let Some((issuer, audience)) = token else {
        return Err("no token: a player signs in first".to_string());
    };
    let pairs = CLIENTS
        .iter()
        .map(|client| (ISSUER, *client))
        .chain(trusted.iter().map(|(by, client)| (by.as_str(), client.as_str())));
    let mut known_issuer = false;
    for (by, client) in pairs {
        if by == issuer {
            known_issuer = true;
            if audience.iter().any(|named| named == client) {
                return Ok(());
            }
        }
    }
    if known_issuer {
        Err(format!("a token of {issuer} for {audience:?}, which is not the Clanker client"))
    } else {
        Err(format!("a token of {issuer}, which this database does not trust"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn token<'a>(issuer: &'a str, audience: &'a [String]) -> Option<(&'a str, &'a [String])> {
        Some((issuer, audience))
    }

    #[test]
    fn a_clanker_sign_in_is_let_in_and_no_token_is_not() {
        let clanker = vec![CLIENTS[0].to_string()];
        assert_eq!(admit(token(ISSUER, &clanker), &[]), Ok(()));
        assert!(admit(None, &[]).unwrap_err().contains("signs in"));
    }

    #[test]
    fn another_client_of_spacetime_auth_is_refused() {
        let other = vec!["client_other".to_string()];
        assert!(admit(token(ISSUER, &other), &[]).unwrap_err().contains("not the Clanker client"));
    }

    #[test]
    fn the_test_issuer_is_let_in_only_once_trusted() {
        let test = vec![TEST_AUDIENCE.to_string()];
        assert!(admit(token(TEST_ISSUER, &test), &[]).unwrap_err().contains("does not trust"));
        let trusted = [(TEST_ISSUER.to_string(), TEST_AUDIENCE.to_string())];
        assert_eq!(admit(token(TEST_ISSUER, &test), &trusted), Ok(()));
        let wrong = vec!["someone-else".to_string()];
        assert!(admit(token(TEST_ISSUER, &wrong), &trusted).is_err());
    }

    #[test]
    fn spacetime_auth_s_own_issuer_without_oidc_is_another_issuer() {
        let clanker = vec![CLIENTS[0].to_string()];
        assert!(admit(token("https://auth.spacetimedb.com", &clanker), &[]).is_err());
    }
}
