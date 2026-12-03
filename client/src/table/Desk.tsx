// Your side of the table: your company, face up for everyone, and your resume, which only you see.

import { Group, Text } from "@mantine/core";
import { kind } from "../domain/domain.ts";
import { EmployeeCard } from "./EmployeeCard.tsx";
import { Fan } from "./Fan.tsx";
import classes from "./table.module.css";

const CARD_WIDTH = 66;

/** A card of the desk, with what the screen has decided a click on it means. */
export interface DeskCard {
  id: bigint;
  kind: number;
  glow: boolean;
  dim: boolean;
  badge: string | undefined;
  onClick: (() => void) | undefined;
}

export function Desk({ company, resume }: { company: readonly DeskCard[]; resume: readonly DeskCard[] }) {
  return (
    <Group gap={8} wrap="nowrap" align="stretch">
      <Row title="Your company" empty="Nobody yet. Accounting employs from your resume." cards={company} />
      <Row title="Your resume" empty="Empty. H.R. hires from the unemployed." cards={resume} />
    </Group>
  );
}

function Row({ title, empty, cards }: { title: string; empty: string; cards: readonly DeskCard[] }) {
  return (
    <div className={classes.panel} style={{ flex: "1 1 0", minHeight: 132 }}>
      <Text size="xs" fw={700} tt="uppercase" c="dimmed">
        {title} · {cards.length}
      </Text>
      {cards.length === 0 ? (
        <Text size="sm" c="dimmed" mt="md">
          {empty}
        </Text>
      ) : (
        <Fan
          cardWidth={CARD_WIDTH}
          items={cards.map((card) => ({
            key: String(card.id),
            card: (
              <EmployeeCard
                kind={kind(card.kind)}
                width={CARD_WIDTH}
                glow={card.glow}
                dim={card.dim}
                badge={card.badge}
                onClick={card.onClick}
              />
            ),
          }))}
        />
      )}
    </div>
  );
}
