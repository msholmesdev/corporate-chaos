// A representative: its kind's picture, square, framed in the colour of the boss it answers to.

import { Stack, Text, Tooltip } from "@mantine/core";
import { IconCrown } from "@tabler/icons-react";
import { kindColor, picture } from "../art/art.ts";
import type { Kind } from "../domain/domain.ts";
import classes from "./table.module.css";

export interface RepTokenProps {
  kind: Kind;
  /** The boss it answers to, if a boss picked its kind. */
  owner?: { name: string; color: string } | undefined;
  /** It leads its guild. */
  crowned?: boolean;
  /** Where it stands, for the tooltip: "Leads the Pirate guild". */
  place?: string | undefined;
  /** What a click does now. */
  hint?: string | undefined;
  size?: number;
  onClick?: (() => void) | undefined;
}

export function RepToken({ kind, owner, crowned, place, hint, size = 44, onClick }: RepTokenProps) {
  const label = owner ? `${kind.name}: ${owner.name}'s representative` : `${kind.name}: nobody's representative`;
  const tip = (
    <Stack gap={2} maw={240}>
      <Text size="sm" fw={800}>
        <Text span inherit c={kindColor(kind.key)}>
          {kind.name}
        </Text>{" "}
        representative
      </Text>
      <Text size="xs" c={owner?.color ?? "dimmed"} fw={700}>
        {owner ? `${owner.name}'s` : "Nobody's: no boss picked this kind"}
      </Text>
      {place && <Text size="xs">{place}</Text>}
      {hint && (
        <Text size="xs" fw={700} c="yellow.4">
          {hint}
        </Text>
      )}
    </Stack>
  );
  return (
    <Tooltip label={tip} openDelay={250} withArrow multiline>
      <span
        className={[classes.token, onClick && classes.tokenPick, owner && classes.tokenOwned].filter(Boolean).join(" ")}
        style={{
          ...picture(kind.key, size - 6, size - 6),
          width: size,
          height: size,
          ...(owner ? { borderColor: owner.color, color: owner.color } : {}),
        }}
        role={onClick ? "button" : undefined}
        aria-label={label}
        onClick={onClick}
      >
        {crowned && (
          <span className={classes.crown}>
            <IconCrown size={16} color={owner?.color ?? "var(--mantine-color-dark-1)"} fill="currentColor" />
          </span>
        )}
      </span>
    </Tooltip>
  );
}
