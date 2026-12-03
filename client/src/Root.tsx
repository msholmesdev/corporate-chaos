// Providers: Mantine (theme, notifications), then the Clanker account, then the SpacetimeDB connection made
// with it. Nothing connects before the player is signed in: the module lets no one else in.

import { MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { useEffect, useMemo, useState } from "react";
import { SpacetimeDBProvider } from "spacetimedb/react";
import { providerFor } from "./account/tokens.ts";
import { type Account, useAccount } from "./account/useAccount.ts";
import { App } from "./App.tsx";
import { connectionBuilder, URI } from "./net/connection.ts";
import { SignInScreen } from "./start/SignInScreen.tsx";
import { theme } from "./theme.ts";

export function Root() {
  const account = useAccount(useMemo(() => providerFor(URI), []));
  return (
    <MantineProvider theme={theme} forceColorScheme="dark">
      <Notifications position="top-center" />
      <Signed account={account} />
    </MantineProvider>
  );
}

/** The game for the player signed in, kept connected while their token is refreshed; the sign-in otherwise. */
function Signed({ account }: { account: Account }) {
  const { state } = account;
  const [session, setSession] = useState<{ subject: string; token: string }>();
  useEffect(() => {
    if (state.kind === "ready" && state.subject !== session?.subject) {
      setSession({ subject: state.subject, token: state.token });
    }
    if (state.kind === "signedOut" && session) setSession(undefined);
  }, [state, session]);

  if (!session) return <SignInScreen account={account} />;
  return <Connected key={session.subject} token={session.token} account={account} />;
}

function Connected({ token, account }: { token: string; account: Account }) {
  // One builder for the player: a refreshed token reaches the connection through the account's `token`.
  const builder = useMemo(() => connectionBuilder(token, account.token), []);
  return (
    <SpacetimeDBProvider connectionBuilder={builder}>
      <App token={token} account={account} />
    </SpacetimeDBProvider>
  );
}
