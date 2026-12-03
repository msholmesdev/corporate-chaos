// The Clanker account's tokens, read as every Clanker program reads them (the Clanker engine's
// `crates/net/src/token.rs`): who signs a player in, the tokens kept, and their claims, read
// unchecked only to know whether a token is worth sending. The server checks the signature.

/** Where a player signs in, and as which app: the `iss` and `aud` a token must have. */
export interface Provider {
  /** `clanker`, SpacetimeAuth's Clanker client; `test`, the Clanker engine's test issuer. */
  name: "clanker" | "test";
  issuer: string;
  token: string;
  client: string;
}

export const CLANKER: Provider = {
  name: "clanker",
  issuer: "https://auth.spacetimedb.com/oidc",
  token: "https://auth.spacetimedb.com/oidc/token",
  client: "client_0357RM5IWUVSW75AnmJSFB",
};

/** The Clanker engine's test issuer, which signs a made-up player in for a server on this machine. */
export const TEST: Provider = {
  name: "test",
  issuer: "http://127.0.0.1:8765",
  token: "http://127.0.0.1:8765/token",
  client: "clanker-test",
};

/** A server on this machine trusts the test issuer; any other, SpacetimeAuth's. */
export function providerFor(uri: string): Provider {
  return /^wss?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(uri) ? TEST : CLANKER;
}

/** A token with less than this many seconds left is refreshed. */
export const REFRESH_WITHIN = 300;
/** A token with less than this many seconds left is not used for a connection. */
export const USABLE_FOR = 60;

/** The tokens as `account.json` and the page's `clanker-account` hold them. */
export interface Held {
  id_token: string;
  refresh_token: string | null;
  /** The ID token's `exp`, in seconds since 1970. */
  expires: number;
  subject: string;
}

/** Where the player stands. */
export type AccountState =
  | { kind: "signedOut"; why?: string }
  | { kind: "signingIn" }
  | { kind: "refreshing" }
  | { kind: "ready"; token: string; subject: string };

/** A JWT's claims, unchecked: only to read what it says. */
export function claims(jwt: string): Record<string, unknown> | undefined {
  const payload = jwt.split(".")[1];
  if (payload === undefined) return undefined;
  try {
    const text = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
    const found: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof found === "object" && found !== null ? (found as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Whether a token's claims name the provider's issuer and, among the audience, its client. */
export function isFor(found: Record<string, unknown>, provider: Provider): boolean {
  const audience = ([] as unknown[]).concat(found.aud ?? []);
  return found.iss === provider.issuer && audience.includes(provider.client);
}

/** The tokens kept, read from their JSON, if they are the provider's; throws why they cannot be used. */
export function heldOf(text: string | null, provider: Provider): Held | undefined {
  if (text === null) return undefined;
  let held: Held;
  try {
    held = JSON.parse(text) as Held;
  } catch {
    throw new Error("the saved sign-in is damaged: sign in again");
  }
  const found = typeof held.id_token === "string" ? claims(held.id_token) : undefined;
  if (!found || !isFor(found, provider)) throw new Error("the saved sign-in is for another app: sign in again");
  return held;
}

/** Whether the tokens want a refresh at `now`. */
export function wantsRefresh(held: Held, now: number): boolean {
  return held.refresh_token !== null && held.expires <= now + REFRESH_WITHIN;
}

/** Where the player stands at `now`, with these tokens. */
export function stateOf(held: Held | undefined, now: number, why?: string): AccountState {
  if (held && held.expires > now + USABLE_FOR) return { kind: "ready", token: held.id_token, subject: held.subject };
  if (held && held.refresh_token !== null) return { kind: "refreshing" };
  if (held) return { kind: "signedOut", why: "the sign-in has expired: sign in again" };
  return why === undefined ? { kind: "signedOut" } : { kind: "signedOut", why };
}

/** What the token endpoint's answer came to. */
export type Exchanged = { ok: Held } | { refused: string } | { unreachable: string };

/** The tokens of the token endpoint's answer, checked to be the provider's: a refresh that gives no new
 * refresh token keeps `kept`. */
export function tokensOf(status: number, body: unknown, provider: Provider, kept: string | null): Exchanged {
  const value = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (status !== 200) {
    const error = value.error;
    if ((status === 400 || status === 401) && typeof error === "string") {
      return { refused: `the sign-in service said ${error}` };
    }
    return { unreachable: `the sign-in service answered ${status}` };
  }
  const idToken = value.id_token;
  if (typeof idToken !== "string") return { refused: "the sign-in service sent no ID token" };
  const found = claims(idToken);
  if (!found) return { refused: "the ID token cannot be read" };
  if (!isFor(found, provider)) return { refused: "the ID token is for another app" };
  if (typeof found.exp !== "number") return { refused: "the ID token says no end" };
  if (typeof found.sub !== "string") return { refused: "the ID token names nobody" };
  const refresh = typeof value.refresh_token === "string" ? value.refresh_token : kept;
  return { ok: { id_token: idToken, refresh_token: refresh, expires: found.exp, subject: found.sub } };
}

/** The page's sign-in for a game whose page is at `href`: `signin/` two folders up, never above the root. A
 * game on the games page is at `play/ID/`, so it finds the page's own. */
export function signInAddress(href: string, test: boolean): string {
  const url = new URL(href);
  const parts = url.pathname
    .slice(0, url.pathname.lastIndexOf("/") + 1)
    .split("/")
    .filter(Boolean);
  const up = parts.slice(0, Math.max(0, parts.length - 2));
  const path = up.map((part) => `${part}/`).join("");
  return `${url.origin}/${path}signin/${test ? "?issuer=test" : ""}`;
}
