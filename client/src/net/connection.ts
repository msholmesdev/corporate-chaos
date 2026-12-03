// The SpacetimeDB connection, made with the player's Clanker account: its ID token is who the player is, the
// same identity in the browser, on the desktop and in the Clanker hub. A token lives fifteen minutes, so a
// reconnect asks the account for the newest one first. A dropped connection reconnects inside the same
// DbConnection, so the cache survives it.

import { DbConnection } from "../module_bindings/index.ts";

export const URI: string = import.meta.env.VITE_SPACETIMEDB_URI ?? "ws://localhost:3000";
export const DATABASE: string = import.meta.env.VITE_SPACETIMEDB_DB ?? "corporate-chaos";

/** A builder for the player of `token`; `fresh` gives their newest token, or undefined once signed out. */
export function connectionBuilder(token: string, fresh: () => string | undefined) {
  // The provider turns automatic reconnect on as well, without options, so the SDK's default backoff
  // (1 s doubling to 30 s) is the one that runs.
  return DbConnection.builder()
    .withUri(URI)
    .withDatabaseName(DATABASE)
    .withToken(token)
    .withTokenProvider(async () => {
      const next = fresh();
      if (next === undefined) throw new Error("signed out");
      return next;
    })
    .withAutomaticReconnect();
}
