// A representative: the picture off its kind's card, cropped square, in the colour of the boss it answers to.

import { Tooltip } from "@mantine/core";
import { IconCrown } from "@tabler/icons-react";
import type { CSSProperties } from "react";
import { cardArt } from "../art/art.ts";
import type { Kind } from "../domain/domain.ts";
import classes from "./table.module.css";

// The card is 480×640 and its picture is the 380×350 from (50, 50). Scaled so the picture's width fills the
// token's inside, the rest falls outside it.
const CARD_WIDTH = 480;
const CARD_HEIGHT = 640;
const PICTURE = { x: 50, y: 50, width: 380 };

/** The background that shows a kind's picture in a square of `inside` pixels. */
export function picture(key: string, inside: number): CSSProperties {
  const scale = inside / PICTURE.width;
  return {
    backgroundImage: `url("${cardArt(key)}")`,
    backgroundSize: `${CARD_WIDTH * scale}px ${CARD_HEIGHT * scale}px`,
    backgroundPosition: `${-PICTURE.x * scale}px ${-PICTURE.y * scale}px`,
  };
}

export interface RepTokenProps {
  kind: Kind;
  /** The boss it answers to, if a boss picked its kind. */
  owner?: { name: string; color: string } | undefined;
  /** It leads its guild. */
  crowned?: boolean;
  size?: number;
  onClick?: (() => void) | undefined;
}

export function RepToken({ kind, owner, crowned, size = 38, onClick }: RepTokenProps) {
  const label = owner ? `${kind.name}: ${owner.name}'s representative` : `${kind.name}: nobody's representative`;
  return (
    <Tooltip label={label} openDelay={350} withArrow>
      <span
        className={`${classes.token} ${onClick ? classes.tokenPick : ""}`}
        style={{
          ...picture(kind.key, size - 6),
          width: size,
          height: size,
          ...(owner ? { borderColor: owner.color } : {}),
        }}
        role={onClick ? "button" : undefined}
        aria-label={label}
        onClick={onClick}
      >
        {crowned && (
          <span className={classes.crown}>
            <IconCrown size={14} color={owner?.color ?? "var(--mantine-color-dark-1)"} fill="currentColor" />
          </span>
        )}
      </span>
    </Tooltip>
  );
}
