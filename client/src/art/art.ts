// The employees' pixel art and colours. Each PNG is a 480×640 card from the old prototypes, named by the kind's
// key; only its picture is shown, and the card around it is drawn by the screen (table/EmployeeCard.tsx).
// Imported, so Vite gives each a relative address (vite.config.ts, `base: "./"`).

import type { CSSProperties } from "react";

const files = import.meta.glob<string>("./*.png", { eager: true, query: "?url", import: "default" });

function file(name: string): string {
  const url = files[`./${name}.png`];
  if (!url) throw new Error(`art/${name}.png is missing`);
  return url;
}

/** The PNG of a kind, by its key (`domain.ts`, `Kind.key`). */
export const cardArt = (key: string): string => file(key);

// The picture is the 380×350 from (50, 50) of the 480×640 PNG.
const PNG = { width: 480, height: 640 };
const PICTURE = { x: 50, y: 50, width: 380, height: 350 };

/** The picture's height over its width. */
export const PICTURE_RATIO = PICTURE.height / PICTURE.width;

/** The background that covers a `width`×`height` box with a kind's picture, centred, and nothing else of the
 * PNG: a square crops the picture's sides. */
export function picture(key: string, width: number, height: number): CSSProperties {
  const scale = Math.max(width / PICTURE.width, height / PICTURE.height);
  const x = PICTURE.x + (PICTURE.width - width / scale) / 2;
  const y = PICTURE.y + (PICTURE.height - height / scale) / 2;
  return {
    backgroundImage: `url("${cardArt(key)}")`,
    backgroundSize: `${PNG.width * scale}px ${PNG.height * scale}px`,
    backgroundPosition: `${-x * scale}px ${-y * scale}px`,
    backgroundRepeat: "no-repeat",
  };
}

/** A kind's colour: the old card's label, lifted where it was too dark to read on the table. */
const COLORS: Record<string, string> = {
  gold_digger: "#ff8a2a",
  pirate: "#d4314f",
  politician: "#f0483a",
  thief: "#6ab4e6",
  farmer: "#20d07e",
  lawyer: "#7f9fd0",
  gamer: "#c0f03a",
  karen: "#ff3d8b",
  taxi: "#ffcc00",
  intern: "#cf4f9f",
};

export const kindColor = (key: string): string => COLORS[key] ?? "#adb5bd";

/** Black or white, whichever reads better on a `#rrggbb` colour (WCAG's contrast). */
export function inkOn(color: string): string {
  const channel = (at: number) => {
    const value = parseInt(color.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const light = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? "#14171d" : "#ffffff";
}

/** The navy behind every picture, so a picture's box can show it while the image loads. */
export const PICTURE_GROUND = "#03244d";
