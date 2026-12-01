// Everyone who has connected, from the public `player` table.

import { Badge, Card, Group, Stack, Text, Title } from "@mantine/core";
import { IconUser } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";
import { PALETTE } from "../theme.ts";
import { rosterCount, type RosterLine } from "./roster.ts";

export function Roster({ lines }: { lines: readonly RosterLine[] }) {
  return (
    <Card withBorder padding="lg">
      <Group justify="space-between" mb="sm">
        <Title order={3}>Roster</Title>
        <Text c="dimmed" size="sm">
          {rosterCount(lines)}
        </Text>
      </Group>
      <Stack gap="xs">
        <AnimatePresence initial={false}>
          {lines.map((line) => (
            <motion.div key={line.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
              <Group gap="sm" wrap="nowrap">
                <IconUser size={18} />
                <Text fw={line.me ? 700 : 400} c={line.named ? undefined : "dimmed"} truncate>
                  {line.label}
                </Text>
                {line.me && <Badge variant="light">You</Badge>}
                <Badge ml="auto" variant="dot" color={line.online ? PALETTE.online : PALETTE.offline}>
                  {line.online ? "Online" : "Away"}
                </Badge>
              </Group>
            </motion.div>
          ))}
        </AnimatePresence>
      </Stack>
    </Card>
  );
}
