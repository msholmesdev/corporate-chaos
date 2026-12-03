// The bosses around the table, in turn order: whose turn it is, how many each holds, and the other
// companies, a pile a kind.

import { Badge, Group, Stack, Text, Tooltip } from "@mantine/core";
import { IconPlayerPlayFilled, IconPlugConnectedX } from "@tabler/icons-react";
import { kind } from "../domain/domain.ts";
import { PALETTE } from "../theme.ts";
import { EmployeeChip, Pile } from "./EmployeeCard.tsx";
import { piles, type Boss } from "./model.ts";
import { RepToken } from "./RepToken.tsx";
import classes from "./table.module.css";

export interface BossListProps {
  bosses: readonly Boss[];
  /** The chair whose turn it is, while the game is on. */
  turn: number | undefined;
  /** Set while a boss is being picked, with what a click on one does. Never called with your own chair. */
  onBoss?: { hint: string; pick: (chair: number) => void } | undefined;
  /** Set while an employee of another company is being picked, with what a click on one does. */
  onEmployee?: { hint: string; pick: (card: bigint) => void } | undefined;
}

export function BossList({ bosses, turn, onBoss, onEmployee }: BossListProps) {
  return (
    <Stack gap={6}>
      {bosses.map((boss) => {
        const pick = onBoss && !boss.me ? () => onBoss.pick(boss.chair) : undefined;
        const theirs = boss.chair === turn;
        const className = [classes.boss, theirs && classes.bossTurn, pick && classes.bossPick]
          .filter(Boolean)
          .join(" ");
        const row = (
          <div
            key={boss.id}
            className={className}
            style={{ borderLeftColor: boss.color }}
            role={pick ? "button" : undefined}
            onClick={pick}
          >
            <Group gap={6} wrap="nowrap">
              {boss.kind !== undefined && (
                <RepToken
                  kind={kind(boss.kind)}
                  owner={{ name: boss.name, color: boss.color }}
                  place={`${boss.me ? "Yours" : `${boss.name}'s`}: get one to lead a guild to win.`}
                  size={30}
                />
              )}
              <Text size="sm" fw={theirs ? 800 : 600} c={boss.color} truncate flex={1}>
                {boss.name}
              </Text>
              {theirs && (
                <Tooltip label={boss.me ? "Your turn" : `${boss.name}'s turn`} withArrow>
                  <IconPlayerPlayFilled size={14} color={boss.color} />
                </Tooltip>
              )}
              {boss.me && (
                <Badge size="xs" variant="light">
                  You
                </Badge>
              )}
              {!boss.online && (
                <Tooltip label="Away: not connected right now" withArrow>
                  <IconPlugConnectedX size={14} color={`var(--mantine-color-${PALETTE.problem}-5)`} />
                </Tooltip>
              )}
              <Tooltip
                label={`${boss.resume} in ${boss.me ? "your" : "their"} resume, face down${boss.me ? " to everyone else" : ""}`}
                withArrow
              >
                <span style={{ cursor: "help" }}>
                  <Pile count={boss.resume} />
                </span>
              </Tooltip>
            </Group>
            {!boss.me && <OtherCompany boss={boss} onEmployee={onEmployee} />}
          </div>
        );
        if (!pick || !onBoss) return row;
        return (
          <Tooltip key={boss.id} label={onBoss.hint} withArrow position="left">
            {row}
          </Tooltip>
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
    <Group gap={7} mt={8}>
      {piles(boss.company).map((pile) => {
        const of = kind(pile.kind);
        const first = pile.cards[0];
        const pick = onEmployee && first && of.plunderable ? () => onEmployee.pick(first.id) : undefined;
        const count = pile.cards.length;
        return (
          <EmployeeChip
            key={pile.kind}
            kind={of}
            width={36}
            glow={pick !== undefined}
            dim={onEmployee !== undefined && pick === undefined}
            badge={count > 1 ? `×${count}` : undefined}
            hint={
              pick
                ? onEmployee?.hint
                : onEmployee
                  ? `A Pirate can't take a ${of.name}.`
                  : `${count} in ${boss.name}'s company.`
            }
            onClick={pick}
          />
        );
      })}
    </Group>
  );
}
