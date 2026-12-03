// One employee as its card, drawn: its name, its picture and its work, in its kind's colour. What a click means is
// the caller's: this draws, and says on hover what it does and, through `hint`, what a click would do now.

import { Stack, Text, Tooltip } from "@mantine/core";
import { IconBuildingSkyscraper } from "@tabler/icons-react";
import type { CSSProperties } from "react";
import { inkOn, kindColor, picture, PICTURE_RATIO } from "../art/art.ts";
import type { Kind } from "../domain/domain.ts";
import classes from "./card.module.css";

/** What an employee does, for a tooltip, and what a click on it would do now. */
export function KindTip({ kind, hint }: { kind: Kind; hint?: string | undefined }) {
  return (
    <Stack gap={3} maw={240}>
      <Text size="sm" fw={800} c={kindColor(kind.key)}>
        {kind.name}
      </Text>
      <Text size="xs" fw={700} tt="uppercase" lts="0.05em">
        {kind.ability}
      </Text>
      <Text size="xs">{kind.text}</Text>
      {hint && (
        <Text size="xs" fw={700} c="yellow.4">
          {hint}
        </Text>
      )}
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
  /** What a click does now, or why it does nothing, shown under the card's text on hover. */
  hint?: string | undefined;
  onClick?: (() => void) | undefined;
}

function look(kind: Kind, width: number): CSSProperties {
  const accent = kindColor(kind.key);
  return { "--w": width, "--accent": accent, "--ink": inkOn(accent) } as CSSProperties;
}

function className(
  base: string | undefined,
  { glow, dim, onClick }: Pick<EmployeeCardProps, "glow" | "dim" | "onClick">,
) {
  return [base, onClick && classes.pick, glow && classes.glow, dim && classes.dim].filter(Boolean).join(" ");
}

export function EmployeeCard({ kind, width, glow, dim, badge, hint, onClick }: EmployeeCardProps) {
  // The picture spans the card inside its border and padding: 2px a side, and 4.5% of the width a side.
  const inside = Math.round(width - 4 - 2 * width * 0.045);
  // Shorter than the whole picture: its navy margin is cropped, to leave the words room.
  const tall = Math.round(inside * PICTURE_RATIO * 0.82);
  return (
    <Tooltip label={<KindTip kind={kind} hint={hint} />} openDelay={300} withArrow multiline>
      <div
        className={className(classes.card, { glow, dim, onClick })}
        style={look(kind, width)}
        role={onClick ? "button" : undefined}
        aria-label={kind.name}
        onClick={onClick}
      >
        {badge && <span className={classes.badge}>{badge}</span>}
        <div className={classes.name}>{kind.name}</div>
        <div className={classes.picture} style={{ ...picture(kind.key, inside, tall), height: tall }} />
        <div className={classes.work}>
          <div className={classes.ability}>{kind.ability}</div>
          <div className={classes.brief}>{kind.brief}</div>
        </div>
      </div>
    </Tooltip>
  );
}

/** The card where it has no room: its picture in a square framed in its kind's colour. */
export function EmployeeChip({ kind, width, glow, dim, badge, hint, onClick }: EmployeeCardProps) {
  return (
    <Tooltip label={<KindTip kind={kind} hint={hint} />} openDelay={300} withArrow multiline>
      <span
        className={className(classes.chip, { glow, dim, onClick })}
        style={{ ...look(kind, width), ...picture(kind.key, width - 4, width - 4), width, height: width }}
        role={onClick ? "button" : undefined}
        aria-label={kind.name}
        onClick={onClick}
      >
        {badge && <span className={classes.badge}>{badge}</span>}
      </span>
    </Tooltip>
  );
}

/** A card face down: an employee nobody may see. */
export function CardBack({ width }: { width: number }) {
  return (
    <span
      className={classes.back}
      style={{ "--w": width, width, height: Math.round(width * 1.42) } as CSSProperties}
      aria-label="A hidden employee"
    >
      {width >= 40 && (
        <span className={classes.backMark}>
          <IconBuildingSkyscraper size={Math.round(width * 0.22)} />
        </span>
      )}
    </span>
  );
}

/** A face-down pile and how many are in it: the unemployed, or a boss's resume. */
export function Pile({ count, width = 12 }: { count: number; width?: number }) {
  return (
    <span className={classes.pile}>
      <span className={classes.pileCards}>
        <CardBack width={width} />
        {count > 1 && <CardBack width={width} />}
      </span>
      <Text span size="sm" fw={600}>
        {count}
      </Text>
    </span>
  );
}
