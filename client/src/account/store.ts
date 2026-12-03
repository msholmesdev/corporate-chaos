// Where the tokens are kept and how they are changed: the page's localStorage in a browser (page.ts), the
// shared account.json on the desktop (desktop.ts). The hook (useAccount.ts) decides when.

import type { Held } from "./tokens.ts";

export type Refreshed =
  | { outcome: "done" }
  | { outcome: "busy" }
  | { outcome: "refused"; why: string }
  | { outcome: "unreachable"; why: string };

export interface AccountStore {
  /** The tokens kept, or undefined; throws why they cannot be used. */
  read(): Promise<Held | undefined>;
  /** Refreshes the tokens if they are near their end and no one else is refreshing them. */
  refresh(): Promise<Refreshed>;
  /** Starts a sign-in. In a browser it opens the page's sign-in in a pop-up, which must follow a click. */
  signIn(): Promise<void>;
  /** Whether a sign-in this store started is still under way. */
  signingIn(): boolean;
  /** Gives up a sign-in under way. */
  giveUp(): void;
  /** Forgets the sign-in, for every Clanker game that shares it. */
  signOut(): Promise<void>;
}
