// The player's Clanker account, polled once a second: the tokens are read again, since the sign-in's pop-up,
// the launcher or another game may have signed in, out or refreshed, and a token near its end is refreshed.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { desktopStore, inShell } from "./desktop.ts";
import { pageStore } from "./page.ts";
import type { AccountStore } from "./store.ts";
import { type AccountState, type Held, type Provider, stateOf, wantsRefresh } from "./tokens.ts";

/** After a refresh that found no network, how long before the next try, in seconds. */
const RETRY_AFTER = 30;

export interface Account {
  state: AccountState;
  /** The newest usable token, for a reconnect: the SDK asks just before. */
  token: () => string | undefined;
  signIn: () => void;
  giveUp: () => void;
  signOut: () => void;
}

export function useAccount(provider: Provider): Account {
  const store: AccountStore = useMemo(() => (inShell() ? desktopStore(provider) : pageStore(provider)), [provider]);
  const [held, setHeld] = useState<Held | undefined>();
  const [why, setWhy] = useState<string | undefined>();
  const [signing, setSigning] = useState(false);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const latest = useRef<Held | undefined>(undefined);
  const busy = useRef(false);
  const retryAt = useRef(0);

  const poll = useCallback(async () => {
    const at = Date.now() / 1000;
    setNow(at);
    setSigning(store.signingIn());
    if (busy.current) return;
    busy.current = true;
    try {
      let found = await store.read().catch((error: unknown) => {
        setWhy(error instanceof Error ? error.message : String(error));
        return undefined;
      });
      if (found && wantsRefresh(found, at) && at >= retryAt.current) {
        const refreshed = await store.refresh();
        if (refreshed.outcome === "refused") setWhy(`Sign in again: ${refreshed.why}`);
        if (refreshed.outcome === "unreachable") {
          setWhy(refreshed.why);
          retryAt.current = at + RETRY_AFTER;
        }
        found = await store.read().catch(() => undefined);
      }
      if (found) setWhy(undefined);
      latest.current = found;
      setHeld(found);
    } finally {
      busy.current = false;
    }
  }, [store]);

  useEffect(() => {
    void poll();
    const timer = setInterval(() => void poll(), 1000);
    return () => clearInterval(timer);
  }, [poll]);

  const state: AccountState = signing && !held ? { kind: "signingIn" } : stateOf(held, now, why);
  return {
    state,
    token: () => {
      const current = latest.current;
      return current && current.expires > Date.now() / 1000 + 5 ? current.id_token : undefined;
    },
    signIn: () => {
      setWhy(undefined);
      setSigning(true);
      store.signIn().then(
        () => void poll(),
        (error: unknown) => {
          setWhy(error instanceof Error ? error.message : String(error));
          setSigning(false);
        },
      );
    },
    giveUp: () => {
      store.giveUp();
      setSigning(false);
    },
    signOut: () => void store.signOut().then(() => poll()),
  };
}
