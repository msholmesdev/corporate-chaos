// Before anything else: the player signs in with their Clanker account, the one sign-in of every Clanker game,
// the launcher and the games page. A player already signed in there never sees this.

import { Button, Center, Loader, Stack, Text, Title } from "@mantine/core";
import { IconBuildingSkyscraper } from "@tabler/icons-react";
import type { Account } from "../account/useAccount.ts";

export function SignInScreen({ account }: { account: Account }) {
  const { state } = account;
  return (
    <Center h="100vh" p="md">
      <Stack align="center" gap="md" maw={440}>
        <IconBuildingSkyscraper size={48} />
        <Title order={1}>Corporate Chaos</Title>
        {state.kind === "signingIn" ? (
          <>
            <Loader />
            <Text ta="center">Finish signing in in the window that opened.</Text>
            <Button variant="subtle" onClick={account.giveUp}>
              Cancel
            </Button>
          </>
        ) : state.kind === "refreshing" ? (
          <>
            <Loader />
            <Text>Signing in…</Text>
          </>
        ) : (
          <>
            <Text ta="center">
              Sign in with your Clanker account to sit at a table. It is the one sign-in of every Clanker game, and your
              friends there are your friends here.
            </Text>
            <Button size="md" onClick={account.signIn}>
              Sign in
            </Button>
            {state.kind === "signedOut" && state.why && (
              <Text size="sm" c="dimmed" ta="center">
                {state.why}
              </Text>
            )}
          </>
        )}
        <Text size="xs" c="dimmed">
          Sign-in by SpacetimeAuth. Powered by SpacetimeDB.
        </Text>
      </Stack>
    </Center>
  );
}
