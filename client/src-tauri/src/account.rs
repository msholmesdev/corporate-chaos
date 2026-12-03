//! The player's Clanker account on the desktop: the one sign-in of every Clanker game, the
//! launcher and the hub, kept in `account.json` in the Clanker data folder (`%APPDATA%\Clanker`
//! on Windows). It follows the Clanker engine's `net::Account` (`clanker-engine`,
//! `crates/net/src/account.rs`) to the letter where another program could notice:
//!
//! - the file's form, `{ id_token, refresh_token, expires, subject }`, written to a file of its
//!   own and renamed over the old, so no program reads half of it;
//! - a refresh only under `account.lock` beside it, which holds the second it was taken and is
//!   stale after [`LOCK_STALE`] seconds, after reading the file again under the lock. A refresh
//!   token is good once: SpacetimeAuth revokes the whole sign-in when an old one comes back;
//! - a refresh that is refused deletes the file, which signs out every program of this machine;
//! - a sign-in through the system's browser, back to `http://127.0.0.1:47615/callback`, the
//!   address registered with SpacetimeAuth.
//!
//! A sign-in with the Clanker engine's test issuer, for a server on this machine, is kept apart, in
//! the folder's `test`, so it never takes the place of the player's real one.
//!
//! The page decides when (`client/src/account/`); these are the steps it asks for.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

/// A lock older than this many seconds was left by a program that stopped.
const LOCK_STALE: u64 = 30;
/// A token with more than this many seconds left is not refreshed.
const REFRESH_WITHIN: u64 = 300;
/// The loopback port of the redirect registered with SpacetimeAuth.
const PORT: u16 = 47615;
/// How long a sign-in waits for the browser, in waits of a tenth of a second: five minutes.
const SIGN_IN_WAITS: u32 = 3000;
const SCOPE: &str = "openid offline_access";

/// Set to give up a sign-in that waits for the browser.
static GIVE_UP: AtomicBool = AtomicBool::new(false);

/// Where a player signs in, and as which app: the `iss` and `aud` a token must have.
struct Provider {
    issuer: &'static str,
    client: &'static str,
    /// The test issuer's: its tokens are kept apart from the real sign-in.
    test: bool,
}

impl Provider {
    /// `clanker`, SpacetimeAuth's Clanker client, or `test`, the Clanker engine's test issuer
    /// for a server on this machine.
    fn named(name: &str) -> Result<Provider, String> {
        match name {
            "clanker" => {
                Ok(Provider {
                issuer: "https://auth.spacetimedb.com/oidc",
                client: "client_0357RM5IWUVSW75AnmJSFB",
                test: false,
            })
            }
            "test" => Ok(Provider { issuer: "http://127.0.0.1:8765", client: "clanker-test", test: true }),
            other => Err(format!("no sign-in is named {other}")),
        }
    }

    fn authorize(&self) -> String {
        format!("{}/auth", self.issuer)
    }

    fn token(&self) -> String {
        format!("{}/token", self.issuer)
    }
}

/// The tokens as `account.json` holds them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Held {
    id_token: String,
    refresh_token: Option<String>,
    /// The ID token's `exp`.
    expires: u64,
    subject: String,
}

/// What a refresh came to, for the page.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(tag = "outcome", content = "why", rename_all = "lowercase")]
pub enum Refreshed {
    /// Refreshed, by this program or, found under the lock, another.
    Done,
    /// Another program holds the lock; the file read next second has its tokens.
    Busy,
    /// The service said no: the sign-in is over, and the file is gone.
    Refused(String),
    /// No answer: try again later.
    Unreachable(String),
}

/// The folder of `provider`'s tokens: the Clanker data folder, or its `test` for the test issuer.
fn folder(provider: &Provider) -> Result<PathBuf, String> {
    let base = data_folder()?;
    Ok(if provider.test { base.join("test") } else { base })
}

/// The Clanker data folder, as the engine's `data_folder` finds it.
fn data_folder() -> Result<PathBuf, String> {
    let set = |name: &str| std::env::var_os(name).filter(|value| !value.is_empty()).map(PathBuf::from);
    let found = match std::env::consts::OS {
        "windows" => set("APPDATA").map(|dir| dir.join("Clanker")),
        "macos" => set("HOME").map(|dir| dir.join("Library/Application Support/Clanker")),
        _ => match set("XDG_DATA_HOME") {
            Some(data) => Some(data.join("clanker")),
            None => set("HOME").map(|dir| dir.join(".local/share/clanker")),
        },
    };
    found.ok_or_else(|| "this system says no folder for an app's data".to_string())
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |since| since.as_secs())
}

/// The tokens kept, if they are `provider`'s; Err when they cannot be used.
fn read(provider: &Provider) -> Result<Option<Held>, String> {
    let path = folder(provider)?.join("account.json");
    let text = match std::fs::read_to_string(&path) {
        Ok(text) => text,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(format!("cannot read {}: {error}", path.display())),
    };
    let held: Held =
        serde_json::from_str(&text).map_err(|_| "the saved sign-in is damaged: sign in again".to_string())?;
    match claims(&held.id_token) {
        Some(found) if is_for(&found, provider) => Ok(Some(held)),
        _ => Err("the saved sign-in is for another app: sign in again".to_string()),
    }
}

fn write(provider: &Provider, held: &Held) -> Result<(), String> {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let dir = folder(provider)?;
    let failed = |error: std::io::Error| format!("cannot save the sign-in in {}: {error}", dir.display());
    std::fs::create_dir_all(&dir).map_err(failed)?;
    let unique = NEXT.fetch_add(1, Ordering::Relaxed);
    let temporary = dir.join(format!("account.{}.{unique}.tmp", std::process::id()));
    let text = serde_json::to_string_pretty(held).map_err(|error| error.to_string())?;
    std::fs::write(&temporary, text).map_err(failed)?;
    std::fs::rename(&temporary, dir.join("account.json")).map_err(|error| {
        let _ = std::fs::remove_file(&temporary);
        failed(error)
    })
}

/// `account.lock`, removed when dropped.
struct Lock(PathBuf);

impl Drop for Lock {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

/// The lock, if no other program holds it. One older than [`LOCK_STALE`] seconds, or that does
/// not say when it was taken, was left by a program that stopped, and is taken over.
fn try_lock(provider: &Provider, now: u64) -> Result<Option<Lock>, String> {
    let dir = folder(provider)?;
    std::fs::create_dir_all(&dir).map_err(|error| format!("cannot make {}: {error}", dir.display()))?;
    let path = dir.join("account.lock");
    for _ in 0..2 {
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                let _ = file.write_all(now.to_string().as_bytes());
                return Ok(Some(Lock(path)));
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
                let taken = std::fs::read_to_string(&path).ok().and_then(|text| text.trim().parse::<u64>().ok());
                match taken {
                    Some(taken) if now < taken + LOCK_STALE => return Ok(None),
                    _ => {
                        let _ = std::fs::remove_file(&path);
                    }
                }
            }
            Err(error) => return Err(format!("cannot lock {}: {error}", path.display())),
        }
    }
    Ok(None)
}

/// Why getting tokens failed: refused, sign in again; or unreachable, try later.
enum Failure {
    Refused(String),
    Unreachable(String),
}

fn post(url: &str, form: &[(&str, &str)]) -> Result<(u16, String), String> {
    let agent: ureq::Agent =
        ureq::Agent::config_builder().http_status_as_error(false).timeout_global(Some(Duration::from_secs(20))).build().into();
    let mut response = agent.post(url).send_form(form.iter().copied()).map_err(|error| error.to_string())?;
    let status = response.status().as_u16();
    let body = response.body_mut().read_to_string().map_err(|error| error.to_string())?;
    Ok((status, body))
}

/// The tokens of the token endpoint's answer, checked to be `provider`'s: a refresh that gives
/// no new refresh token keeps `kept`.
fn tokens(answer: Result<(u16, String), String>, provider: &Provider, kept: Option<&str>) -> Result<Held, Failure> {
    let (status, body) =
        answer.map_err(|why| Failure::Unreachable(format!("cannot reach the sign-in service: {why}")))?;
    let value: Value = serde_json::from_str(&body).unwrap_or(Value::Null);
    if status != 200 {
        return Err(match (status, value["error"].as_str()) {
            (400 | 401, Some(error)) => Failure::Refused(format!("the sign-in service said {error}")),
            _ => Failure::Unreachable(format!("the sign-in service answered {status}")),
        });
    }
    let refused = |why: &str| Failure::Refused(why.to_string());
    let id_token = value["id_token"].as_str().ok_or_else(|| refused("the sign-in service sent no ID token"))?;
    let found = claims(id_token).ok_or_else(|| refused("the ID token cannot be read"))?;
    if !is_for(&found, provider) {
        return Err(refused("the ID token is for another app"));
    }
    let expires = found["exp"].as_u64().ok_or_else(|| refused("the ID token says no end"))?;
    let subject = found["sub"].as_str().ok_or_else(|| refused("the ID token names nobody"))?;
    Ok(Held {
        id_token: id_token.to_string(),
        refresh_token: value["refresh_token"].as_str().or(kept).map(str::to_string),
        expires,
        subject: subject.to_string(),
    })
}

/// Whether a token's claims name `provider`'s issuer and, among the audience, its client.
fn is_for(claims: &Value, provider: &Provider) -> bool {
    let audience: Vec<&str> = match &claims["aud"] {
        Value::String(one) => vec![one.as_str()],
        Value::Array(many) => many.iter().filter_map(Value::as_str).collect(),
        _ => Vec::new(),
    };
    claims["iss"].as_str() == Some(provider.issuer) && audience.contains(&provider.client)
}

/// A JWT's claims, unchecked: only to read what it says.
fn claims(jwt: &str) -> Option<Value> {
    let mut parts = jwt.split('.');
    let (_, payload, _) = (parts.next()?, parts.next()?, parts.next()?);
    serde_json::from_slice(&b64url_decode(payload)?).ok()
}

const B64: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/// Base64url with no padding, as PKCE and JWTs write it.
fn b64url(bytes: &[u8]) -> String {
    let mut out = String::new();
    for chunk in bytes.chunks(3) {
        let bits = chunk.iter().enumerate().fold(0u32, |bits, (at, byte)| bits | (u32::from(*byte) << (16 - 8 * at)));
        for at in 0..=chunk.len() {
            out.push(B64[((bits >> (18 - 6 * at)) & 63) as usize] as char);
        }
    }
    out
}

fn b64url_decode(text: &str) -> Option<Vec<u8>> {
    let (mut bits, mut count, mut out) = (0u32, 0, Vec::new());
    for c in text.bytes().filter(|c| *c != b'=') {
        bits = (bits << 6) | B64.iter().position(|b| *b == c)? as u32;
        count += 6;
        if count >= 8 {
            count -= 8;
            out.push((bits >> count) as u8);
        }
    }
    Some(out)
}

fn encode(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => (byte as char).to_string(),
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

fn decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let (mut out, mut at) = (Vec::new(), 0);
    while at < bytes.len() {
        let hex = bytes.get(at + 1..at + 3).and_then(|hex| std::str::from_utf8(hex).ok());
        match (bytes[at], hex.and_then(|hex| u8::from_str_radix(hex, 16).ok())) {
            (b'%', Some(byte)) => {
                out.push(byte);
                at += 3;
            }
            (b'+', _) => {
                out.push(b' ');
                at += 1;
            }
            (byte, _) => {
                out.push(byte);
                at += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn random(count: usize) -> Result<Vec<u8>, String> {
    let mut bytes = vec![0u8; count];
    getrandom::fill(&mut bytes).map_err(|error| format!("the system gave no randomness: {error}"))?;
    Ok(bytes)
}

/// Opens `url` in the system's browser, as the Clanker launcher does: no shell reads it.
fn open_page(url: &str) -> Result<(), String> {
    let plain = |c: char| c.is_ascii_alphanumeric() || "-._~:/?#[]@!$&()*+,;=%".contains(c);
    if !(url.starts_with("https://") || url.starts_with("http://")) || !url.chars().all(plain) {
        return Err(format!("`{url}` is not the address of a page"));
    }
    let (program, args): (&str, Vec<&str>) = match std::env::consts::OS {
        "windows" => ("rundll32", vec!["url.dll,FileProtocolHandler", url]),
        "macos" => ("open", vec![url]),
        _ => ("xdg-open", vec![url]),
    };
    std::process::Command::new(program)
        .args(args)
        .spawn()
        .map(|_| ())
        .map_err(|error| format!("cannot open the browser: {error}"))
}

/// The tokens kept for `provider`, None if there are none.
pub fn held(provider: &str) -> Result<Option<Held>, String> {
    read(&Provider::named(provider)?)
}

/// Forgets the sign-in on this machine, for every Clanker program.
pub fn sign_out(provider: &str) -> Result<(), String> {
    let provider = Provider::named(provider)?;
    GIVE_UP.store(true, Ordering::Relaxed);
    match std::fs::remove_file(folder(&provider)?.join("account.json")) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

/// Refreshes the tokens if they are near their end and no other program is refreshing them.
/// Blocks for as long as the token endpoint takes.
pub fn refresh(provider: &str) -> Result<Refreshed, String> {
    let provider = Provider::named(provider)?;
    let now = now();
    let Some(lock) = try_lock(&provider, now)? else { return Ok(Refreshed::Busy) };
    // Read again under the lock: another program may just have refreshed.
    let held = match read(&provider) {
        Ok(Some(held)) => held,
        Ok(None) => return Ok(Refreshed::Done),
        Err(why) => return Ok(Refreshed::Refused(why)),
    };
    let Some(refresh) = held.refresh_token.clone().filter(|_| held.expires <= now + REFRESH_WITHIN) else {
        return Ok(Refreshed::Done);
    };
    let form = [("grant_type", "refresh_token"), ("refresh_token", refresh.as_str()), ("client_id", provider.client)];
    let result = match tokens(post(&provider.token(), &form), &provider, Some(&refresh)) {
        Ok(new) => match write(&provider, &new) {
            Ok(()) => Refreshed::Done,
            Err(why) => Refreshed::Unreachable(why),
        },
        Err(Failure::Refused(why)) => {
            // The sign-in is over, for every program of this machine.
            let _ = std::fs::remove_file(folder(&provider)?.join("account.json"));
            Refreshed::Refused(why)
        }
        Err(Failure::Unreachable(why)) => Refreshed::Unreachable(why),
    };
    drop(lock);
    Ok(result)
}

/// Signs in through the system's browser and keeps the tokens. Blocks until the browser comes
/// back, [`give_up`] is called, or five minutes pass.
pub fn sign_in(provider: &str) -> Result<Held, String> {
    let provider = Provider::named(provider)?;
    GIVE_UP.store(false, Ordering::Relaxed);
    let listener = TcpListener::bind(("127.0.0.1", PORT)).map_err(|error| {
        format!("cannot wait for the sign-in on port {PORT}, which another program may be using: {error}")
    })?;
    let redirect = format!("http://127.0.0.1:{PORT}/callback");
    let verifier = b64url(&random(32)?);
    let challenge = b64url(&Sha256::digest(verifier.as_bytes()));
    let state = b64url(&random(16)?);
    let url = format!(
        "{}?client_id={}&redirect_uri={}&response_type=code&scope={}\
         &code_challenge={challenge}&code_challenge_method=S256&state={state}&prompt=consent",
        provider.authorize(),
        encode(provider.client),
        encode(&redirect),
        encode(SCOPE),
    );
    open_page(&url)?;
    let code = wait_for_code(&listener, &state).map_err(|failure| match failure {
        Failure::Refused(why) | Failure::Unreachable(why) => why,
    })?;
    let form = [
        ("grant_type", "authorization_code"),
        ("code", code.as_str()),
        ("redirect_uri", redirect.as_str()),
        ("client_id", provider.client),
        ("code_verifier", verifier.as_str()),
    ];
    let held = tokens(post(&provider.token(), &form), &provider, None).map_err(|failure| match failure {
        Failure::Refused(why) | Failure::Unreachable(why) => why,
    })?;
    if GIVE_UP.load(Ordering::Relaxed) {
        return Err("the sign-in was given up".to_string());
    }
    write(&provider, &held)?;
    Ok(held)
}

/// Gives up a sign-in that waits for the browser, letting the port go.
pub fn give_up() {
    GIVE_UP.store(true, Ordering::Relaxed);
}

/// Waits on `listener` for the browser's redirect, answering every request, and gives its code
/// once one comes with `state`.
fn wait_for_code(listener: &TcpListener, state: &str) -> Result<String, Failure> {
    listener.set_nonblocking(true).map_err(|error| Failure::Unreachable(error.to_string()))?;
    for _ in 0..SIGN_IN_WAITS {
        if GIVE_UP.load(Ordering::Relaxed) {
            return Err(Failure::Unreachable("the sign-in was given up".to_string()));
        }
        let Ok((stream, _)) = listener.accept() else {
            std::thread::sleep(Duration::from_millis(100));
            continue;
        };
        if let Some(found) = answer_redirect(stream, state) {
            return found;
        }
    }
    Err(Failure::Unreachable("the browser did not come back in five minutes".to_string()))
}

/// Answers one request to the loopback port: None for one that is not the redirect, such as the
/// browser's ask for an icon.
fn answer_redirect(mut stream: TcpStream, state: &str) -> Option<Result<String, Failure>> {
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let mut buffer = [0u8; 8192];
    let read = stream.read(&mut buffer).unwrap_or(0);
    let request = String::from_utf8_lossy(&buffer[..read]).to_string();
    let target = request.split_whitespace().nth(1).unwrap_or("");
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    if path != "/callback" {
        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        return None;
    }
    let param = |name: &str| {
        query.split('&').find_map(|pair| pair.strip_prefix(name)?.strip_prefix('=')).map(decode)
    };
    let again = "The sign-in did not finish. Go back to Corporate Chaos to try again.";
    let (found, page) = if param("state").as_deref() != Some(state) {
        (Err(Failure::Refused("the sign-in came back for another request".into())), again)
    } else if let Some(error) = param("error") {
        (Err(Failure::Refused(format!("the sign-in was refused: {error}"))), again)
    } else if let Some(code) = param("code") {
        (Ok(code), "Signed in. You can close this tab and go back to Corporate Chaos.")
    } else {
        (Err(Failure::Refused("the sign-in came back with no code".into())), again)
    };
    let body = format!(
        "<!doctype html><meta charset=\"utf-8\"><title>Clanker Games</title>\
         <body style=\"font-family:sans-serif;margin:3em\"><p>{page}</p>"
    );
    let _ = stream.write_all(
        format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
        .as_bytes(),
    );
    Some(found)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64url_reads_back_what_it_writes_and_makes_pkce_s_challenge() {
        for text in [&b""[..], b"a", b"ab", b"abc", b"any carnal pleas"] {
            assert_eq!(b64url_decode(&b64url(text)).unwrap(), text);
        }
        // The engine's own check: Python's base64.urlsafe_b64encode of the SHA-256, unpadded.
        let challenge = b64url(&Sha256::digest(b"dBjftJeZ4CVP-mJ92K9mRiz5fkU-BjJIStQMuFpgQKA"));
        assert_eq!(challenge, "8-qvuryQbSX0ykJSldoOp519lMr2QhAluf-GSTq5Qhg");
    }

    #[test]
    fn a_token_is_the_provider_s_only_with_its_issuer_and_client() {
        let clanker = Provider::named("clanker").unwrap();
        let with = |claims: Value| is_for(&claims, &clanker);
        assert!(with(serde_json::json!({ "iss": clanker.issuer, "aud": clanker.client })));
        assert!(with(serde_json::json!({ "iss": clanker.issuer, "aud": ["other", clanker.client] })));
        assert!(!with(serde_json::json!({ "iss": clanker.issuer, "aud": "client_other" })));
        assert!(!with(serde_json::json!({ "iss": "https://auth.spacetimedb.com", "aud": clanker.client })));
    }

    #[test]
    fn a_refused_answer_is_refused_and_a_refresh_keeps_its_token_when_given_none() {
        let test = Provider::named("test").unwrap();
        let refused = tokens(Ok((400, r#"{"error":"invalid_grant"}"#.into())), &test, None);
        assert!(matches!(refused, Err(Failure::Refused(why)) if why.contains("invalid_grant")));
        assert!(matches!(tokens(Ok((503, String::new())), &test, None), Err(Failure::Unreachable(_))));
        let payload = b64url(br#"{"iss":"http://127.0.0.1:8765","aud":"clanker-test","sub":"ada","exp":99}"#);
        let body = format!(r#"{{"id_token":"x.{payload}.y"}}"#);
        let Ok(held) = tokens(Ok((200, body)), &test, Some("kept")) else { panic!("refused") };
        assert_eq!((held.subject.as_str(), held.expires, held.refresh_token.as_deref()), ("ada", 99, Some("kept")));
    }

    #[test]
    fn the_redirect_s_code_is_decoded() {
        assert_eq!(decode("a%2Fb+c"), "a/b c");
        assert_eq!(encode("http://127.0.0.1:47615/callback"), "http%3A%2F%2F127.0.0.1%3A47615%2Fcallback");
    }
}
