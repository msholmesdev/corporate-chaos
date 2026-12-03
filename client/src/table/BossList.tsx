// The bosses around the table, in turn order: whose turn it is, how many each holds, and the other
// companies, a pile a kind.

import { Badge, Group, Stack, Text, Tooltip } from "@mantine/core";
import { IconCards, IconPlugConnectedX } from "@tabler/icons-react";
import { kind } from "../domain/domain.ts";
import { PALETTE } from "../theme.ts";
import { EmployeeCard } from "./EmployeeCard.tsx";
import { piles, type Boss } from "./model.ts";
import { RepToken } from "./RepToken.tsx";
import classes from "./table.module.css";

export interface BossListProps {
  bosses: readonly Boss[];
  /** The chair whose turn it is, while the game is on. */
  turn: number | undefined;
  /** Set while a boss is being picked. Never called with your own chair. */
  onBoss?: ((chair: number) => void) | undefined;
  /** Set while an employee of another company is being picked. */
  onEmployee?: ((card: bigint) => void) | undefined;
}

export function BossList({ bosses, turn, onBoss, onEmployee }: BossListProps) {
  return (
    <Stack gap={6}>
      {bosses.map((boss) => {
        const pick = onBoss && !boss.me ? () => onBoss(boss.chair) : undefined;
        const className = [classes.boss, boss.chair === turn && classes.bossTurn, pick && classes.bossPick]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={boss.id}
            className={className}
            style={{ borderLeftColor: boss.color }}
            role={pick ? "button" : undefined}
            onClick={pick}
          >
            <Group gap={6} wrap="nowrap">
              {boss.kind !== undefined && (
                <RepToken kind={kind(boss.kind)} owner={{ name: boss.name, color: boss.color }} size={26} />
              )}
              <Text size="sm" fw={boss.chair === turn ? 700 : 500} truncate flex={1}>
                {boss.name}
              </Text>
              {boss.me && (
                <Badge size="xs" variant="light">
                  You
                </Badge>
              )}
              {!boss.online && (
                <Tooltip label="Away" withArrow>
                  <IconPlugConnectedX size={14} color={`var(--mantine-color-${PALETTE.problem}-5)`} />
                </Tooltip>
              )}
              <Tooltip label={`${boss.resume} in their resume`} withArrow>
                <Group gap={2} wrap="nowrap">
                  <IconCards size={14} />
                  <Text size="xs">{boss.resume}</Text>
                </Group>
              </Tooltip>
            </Group>
            {!boss.me && <OtherCompany boss={boss} onEmployee={onEmployee} />}
          </div>
        );
      })}
    </Stack>
  );
}

function OtherCompany({ boss, onEmployee }: { boss: Boss; onEmployee: BossListProps["onEmployee"] }) {
  if (boss.company.length === 0) {
    return (
      <Text size="xs" c="dimmed" mt={4}>
        No company yet
      </Text>
    );
  }
  return (
    <Group gap={5} mt={8}>
      {piles(boss.company).map((pile) => {
        const of = kind(pile.kind);
        const first = pile.cards[0];
        const pick = onEmployee && first && of.plunderable ? () => onEmployee(first.id) : undefined;
        return (
          <EmployeeCard
            key={pile.kind}
            kind={of}
            width={30}
            glow={pick !== undefined}
            dim={onEmployee !== undefined && pick === undefined}
            badge={pile.cards.length > 1 ? `×${pile.cards.length}` : undefined}
            onClick={pick}
          />
        );
      })}
    </Group>
  );
}
