// Your side of the table: your company, face up for everyone, and your resume, which only you see.

import { Group, Text, Tooltip } from "@mantine/core";
import { useViewportSize } from "@mantine/hooks";
import { IconInfoCircle } from "@tabler/icons-react";
import { kind } from "../domain/domain.ts";
import { EmployeeCard } from "./EmployeeCard.tsx";
import { Fan } from "./Fan.tsx";
import classes from "./table.module.css";

/** A card's width for a window this tall: the board keeps the rest. */
export const deskCardWidth = (height: number): number => Math.round(Math.min(150, Math.max(96, height * 0.13)));

/** A card of the desk, with what the screen has decided a click on it means. */
export interface DeskCard {
  id: bigint;
  kind: number;
  glow: boolean;
  dim: boolean;
  badge: string | undefined;
  /** What a click does now, or why it does nothing. */
  hint: string | undefined;
  onClick: (() => void) | undefined;
}

export function Desk({ company, resume }: { company: readonly DeskCard[]; resume: readonly DeskCard[] }) {
  const { height } = useViewportSize();
  const width = deskCardWidth(height || 600);
  return (
    <Group gap={8} wrap="nowrap" align="stretch">
      <Row
        title="Your company"
        about="Face up, for everyone to see. At Management each may work once."
        empty="Nobody yet. Accounting employs from your resume."
        cards={company}
        width={width}
      />
      <Row
        title="Your resume"
        about="Your hand: only you see it. H.R. hires into it, and Accounting employs from it."
        empty="Empty. H.R. hires from the unemployed."
        cards={resume}
        width={width}
      />
    </Group>
  );
}

function Row(props: { title: string; about: string; empty: string; cards: readonly DeskCard[]; width: number }) {
  const { title, about, empty, cards, width } = props;
  return (
    <div className={classes.panel} style={{ flex: "1 1 0", minHeight: Math.round(width * 1.42) + 44 }}>
      <Tooltip label={about} withArrow multiline maw={260} position="top-start" openDelay={250}>
        <Group gap={4} w="fit-content" style={{ cursor: "help" }}>
          <Text size="xs" fw={800} tt="uppercase" c="dimmed">
            {title} · {cards.length}
          </Text>
          <IconInfoCircle size={13} color="var(--mantine-color-dimmed)" />
        </Group>
      </Tooltip>
      {cards.length === 0 ? (
        <Text size="sm" c="dimmed" mt="md">
          {empty}
        </Text>
      ) : (
        <Fan
          cardWidth={width}
          items={cards.map((card) => ({
            key: String(card.id),
            card: (
              <EmployeeCard
                kind={kind(card.kind)}
                width={width}
                glow={card.glow}
                dim={card.dim}
                badge={card.badge}
                hint={card.hint}
                onClick={card.onClick}
              />
            ),
          }))}
        />
      )}
    </div>
  );
}
