// The SpacetimeDB connection. A player's token is kept in localStorage so a reload keeps the same identity.
// A dropped connection reconnects inside the same DbConnection, so the identity and the cache survive it.
//
// The key carries the game's name: on the games page every game shares one origin, and so one localStorage.

import { DbConnection } from "../module_bindings/index.ts";

export const URI: string = import.meta.env.VITE_SPACETIMEDB_URI ?? "ws://localhost:3000";
export const DATABASE: string = import.meta.env.VITE_SPACETIMEDB_DB ?? "corporate-chaos";
const TOKEN_KEY = `corporate-chaos:${DATABASE}:token`;

function savedToken(): string | undefined {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Private windows can refuse storage. The session still works, with a new identity next time.
  }
}

/** Drops the saved identity and reloads: the way out when the server no longer accepts the token. */
export function forgetIdentity(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing saved, nothing to forget.
  }
  location.reload();
}

export function connectionBuilder() {
  // The provider turns automatic reconnect on as well, without options, so the SDK's default backoff
  // (1 s doubling to 30 s) is the one that runs.
  const builder = DbConnection.builder()
    .withUri(URI)
    .withDatabaseName(DATABASE)
    .withToken(savedToken())
    .withAutomaticReconnect();
  const remember = (token: string) => {
    saveToken(token);
    // The provider rebuilds from this builder when it remounts, so it must carry the live token. Left with
    // the page-load snapshot, a first visit would come back as a brand-new identity.
    builder.withToken(token);
  };
  return builder
    .onConnect((_conn, _identity, token) => remember(token))
    .onAutomaticReconnect((_conn, _identity, token) => remember(token));
}
