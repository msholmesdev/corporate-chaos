// The Clanker account in the desktop shell: `account.json` in the Clanker data folder, which the launcher and
// every Clanker game share, kept by the shell's own commands (client/src-tauri/src/account.rs). This file is
// the only one that calls the shell, and only once `inShell()` says the page is in it: in a browser the page
// never reaches here.

import { invoke, isTauri } from "@tauri-apps/api/core";
import type { AccountStore, Refreshed } from "./store.ts";
import type { Held, Provider } from "./tokens.ts";

export function inShell(): boolean {
  return isTauri();
}

export function desktopStore(provider: Provider): AccountStore {
  const args = { provider: provider.name };
  let signing = false;
  return {
    async read() {
      try {
        return (await invoke<Held | null>("account_held", args)) ?? undefined;
      } catch (error) {
        throw new Error(String(error));
      }
    },
    async refresh() {
      try {
        return await invoke<Refreshed>("account_refresh", args);
      } catch (error) {
        return { outcome: "unreachable", why: String(error) };
      }
    },
    async signIn() {
      signing = true;
      try {
        await invoke<Held>("account_sign_in", args);
      } catch (error) {
        throw new Error(String(error));
      } finally {
        signing = false;
      }
    },
    signingIn() {
      return signing;
    },
    giveUp() {
      void invoke("account_give_up");
    },
    async signOut() {
      await invoke("account_sign_out", args);
    },
  };
}
