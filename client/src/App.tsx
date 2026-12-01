// The one screen so far: your name and the roster. It stands in for the game, and proves each part of the
// stack: a table read, a reducer call, and a rule shared with the module.

import { Badge, Container, Group, Stack, Title } from "@mantine/core";
import { IconBuildingSkyscraper } from "@tabler/icons-react";
import { useMemo } from "react";
import { useSpacetimeDB, useTable } from "spacetimedb/react";
import { tables } from "./module_bindings/index.ts";
import { DATABASE, URI, forgetIdentity } from "./net/connection.ts";
import { useIntents } from "./net/useIntents.ts";
import { NameForm } from "./roster/NameForm.tsx";
import { Roster } from "./roster/Roster.tsx";
import { rosterLines } from "./roster/roster.ts";
import { StatusScreen } from "./start/StatusScreen.tsx";
import { PALETTE } from "./theme.ts";

export function App() {
  const { isActive, identity, connectionError } = useSpacetimeDB();
  const [players, ready] = useTable(tables.player);
  const intents = useIntents();
  const me = identity?.toHexString();
  const lines = useMemo(
    () =>
      rosterLines(
        players.map((p) => ({ id: p.identity.toHexString(), name: p.name, connections: p.connections })),
        me,
      ),
    [players, me],
  );

  if (!ready) {
    if (connectionError) {
      return (
        <StatusScreen
          message="Can't reach the office"
          detail={`${DATABASE} at ${URI}: ${connectionError.message}`}
          actions={[
            { label: "Try again", onClick: () => location.reload() },
            { label: "Forget the saved identity and retry", onClick: forgetIdentity },
          ]}
        />
      );
    }
    return <StatusScreen message="Connecting…" loading />;
  }

  const mine = players.find((p) => p.identity.toHexString() === me);
  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <Group justify="space-between">
          <Group gap="sm">
            <IconBuildingSkyscraper size={32} />
            <Title order={1}>Corporate Chaos</Title>
          </Group>
          {!isActive && <Badge color={PALETTE.problem}>Reconnecting…</Badge>}
        </Group>
        {/* Keyed by the stored name, so a rename from another window refills the box. */}
        <NameForm key={mine?.name ?? ""} current={mine?.name} intents={intents} />
        <Roster lines={lines} />
      </Stack>
    </Container>
  );
}
