// Not at a table yet: the tables there are, and a button to open one.

import { Badge, Button, Card, Group, Stack, Text, Title } from "@mantine/core";
import { IconArmchair, IconPlus } from "@tabler/icons-react";
import { limits } from "../domain/domain.ts";
import type { Intents } from "../net/useIntents.ts";
import { PALETTE } from "../theme.ts";
import type { Office } from "./lobby.ts";

export function Offices({ offices, intents }: { offices: readonly Office[]; intents: Intents }) {
  const { maxBosses, winTargetDefault } = limits();
  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="sm">
        <Title order={3}>Tables</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => void intents.hostGame(winTargetDefault)}>
          Host a game
        </Button>
      </Group>
      {offices.length === 0 ? (
        <Text c="dimmed" size="sm">
          Nobody is hosting. Open a table and the others can join it.
        </Text>
      ) : (
        <Stack gap="xs">
          {offices.map((office) => (
            <Group key={String(office.id)} gap="sm" wrap="nowrap">
              <IconArmchair size={18} />
              <Text truncate flex={1}>
                {office.name}
              </Text>
              <Text size="sm" c="dimmed">
                {office.bosses}/{maxBosses}
              </Text>
              <Badge variant="light" color={office.open ? undefined : PALETTE.offline}>
                {office.status}
              </Badge>
              <Button size="compact-sm" disabled={!office.open} onClick={() => void intents.joinGame(office.id)}>
                Join
              </Button>
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}
