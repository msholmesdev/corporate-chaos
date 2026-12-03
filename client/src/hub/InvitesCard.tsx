// The invites to a table of this game, on the screen before you sit down: one click joins.

import { Button, Card, Group, Stack, Text, Title } from "@mantine/core";
import { IconMailOpened } from "@tabler/icons-react";
import { inviteLines } from "./hub.ts";
import type { Hub } from "./useHub.ts";

export function InvitesCard({
  hub,
  database,
  join,
}: {
  hub: Hub;
  database: string;
  join: (table: bigint) => Promise<boolean>;
}) {
  const invites = inviteLines(hub.invites, database).filter((invite) => invite.table !== undefined);
  if (invites.length === 0) return null;
  return (
    <Card withBorder padding="lg">
      <Group gap="xs" mb="sm">
        <IconMailOpened size={20} />
        <Title order={3}>Invites</Title>
      </Group>
      <Stack gap="xs">
        {invites.map((invite) => (
          <Group key={String(invite.id)} wrap="nowrap">
            <Text flex={1}>{invite.text}</Text>
            <Button
              size="compact-sm"
              onClick={() => {
                const table = invite.table;
                if (table !== undefined) void join(table).then((joined) => joined && hub.acceptInvite(invite.id));
              }}
            >
              Join
            </Button>
            <Button size="compact-sm" variant="subtle" onClick={() => void hub.declineInvite(invite.id)}>
              Decline
            </Button>
          </Group>
        ))}
      </Stack>
    </Card>
  );
}
