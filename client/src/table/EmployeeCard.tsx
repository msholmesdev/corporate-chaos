// One employee as its card. What a click means is the caller's: this draws, and says who it is on hover.

import { Stack, Text, Tooltip } from "@mantine/core";
import { cardArt, cardBack } from "../art/art.ts";
import type { Kind } from "../domain/domain.ts";
import classes from "./table.module.css";

export function KindTip({ kind }: { kind: Kind }) {
  return (
    <Stack gap={2} maw={220}>
      <Text size="sm" fw={700}>
        {kind.name}
      </Text>
      <Text size="xs" fs="italic">
        {kind.ability}
      </Text>
      <Text size="xs">{kind.text}</Text>
    </Stack>
  );
}

export interface EmployeeCardProps {
  kind: Kind;
  width: number;
  /** Lit: it can act now. */
  glow?: boolean;
  /** Greyed: it has nothing to do this turn. */
  dim?: boolean;
  /** A word or a count at its corner. */
  badge?: string | undefined;
  onClick?: (() => void) | undefined;
}

export function EmployeeCard({ kind, width, glow, dim, badge, onClick }: EmployeeCardProps) {
  const className = [classes.card, onClick && classes.cardPick, glow && classes.cardGlow, dim && classes.cardDim]
    .filter(Boolean)
    .join(" ");
  return (
    <Tooltip label={<KindTip kind={kind} />} openDelay={350} withArrow multiline>
      <div
        className={className}
        style={{ width }}
        role={onClick ? "button" : undefined}
        aria-label={kind.name}
        onClick={onClick}
      >
        {badge && <span className={classes.cardBadge}>{badge}</span>}
        <img src={cardArt(kind.key)} alt={kind.name} draggable={false} />
      </div>
    </Tooltip>
  );
}

/** A card face down: an employee nobody may see. */
export function CardBack({ width }: { width: number }) {
  return (
    <div className={classes.card} style={{ width }}>
      <img src={cardBack()} alt="A hidden employee" draggable={false} />
    </div>
  );
}
