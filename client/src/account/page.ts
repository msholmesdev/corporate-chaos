// The Clanker account in a browser: the tokens the games page's sign-in writes in localStorage under
// `clanker-account`, on the page's origin, which every game of the page shares. As the Clanker engine's
// `crates/net/src/page_account.rs`: the sign-in opens in a pop-up, the game reads the tokens once a second,
// and a refresh is made under the Web Lock of the same name after reading them again under it, so no two
// frames or tabs refresh with one refresh token. A refresh that is refused deletes them.

import type { AccountStore, Refreshed } from "./store.ts";
import { heldOf, type Provider, signInAddress, tokensOf, wantsRefresh } from "./tokens.ts";

export const STORAGE_KEY = "clanker-account";

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

async function locked<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, work) : work();
}

export function pageStore(provider: Provider): AccountStore {
  let popup: Window | null = null;
  const read = async () => heldOf(storage()?.getItem(STORAGE_KEY) ?? null, provider);
  return {
    read,
    async refresh(): Promise<Refreshed> {
      return locked(async () => {
        // Read again under the lock: another frame may just have refreshed.
        const held = await read().catch(() => undefined);
        if (!held || !wantsRefresh(held, Date.now() / 1000)) return { outcome: "done" };
        let status: number;
        let body: unknown;
        try {
          const answer = await fetch(provider.token, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              grant_type: "refresh_token",
              refresh_token: held.refresh_token ?? "",
              client_id: provider.client,
            }),
          });
          status = answer.status;
          body = await answer.json().catch(() => ({}));
        } catch (error) {
          return { outcome: "unreachable", why: `cannot reach the sign-in service: ${String(error)}` };
        }
        const exchanged = tokensOf(status, body, provider, held.refresh_token);
        if ("ok" in exchanged) {
          storage()?.setItem(STORAGE_KEY, JSON.stringify(exchanged.ok));
          return { outcome: "done" };
        }
        if ("refused" in exchanged) {
          // The sign-in is over, for every game of the page.
          storage()?.removeItem(STORAGE_KEY);
          return { outcome: "refused", why: exchanged.refused };
        }
        return { outcome: "unreachable", why: exchanged.unreachable };
      });
    },
    async signIn() {
      const url = signInAddress(location.href, provider.name === "test");
      popup = window.open(url, "clanker-sign-in", "popup,width=480,height=720");
      if (!popup) throw new Error("the browser kept the sign-in from opening: allow pop-ups for this page");
    },
    signingIn() {
      if (popup?.closed) popup = null;
      return popup !== null;
    },
    giveUp() {
      popup?.close();
      popup = null;
    },
    async signOut() {
      storage()?.removeItem(STORAGE_KEY);
    },
  };
}
