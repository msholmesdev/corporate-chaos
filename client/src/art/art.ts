// The employees' pixel art: one 480×640 card a kind, named by the kind's key, and the back of a card.
// Imported, so Vite gives each a relative address (vite.config.ts, `base: "./"`).

const files = import.meta.glob<string>("./*.png", { eager: true, query: "?url", import: "default" });

function file(name: string): string {
  const url = files[`./${name}.png`];
  if (!url) throw new Error(`art/${name}.png is missing`);
  return url;
}

/** The card of a kind, by its key (`domain.ts`, `Kind.key`). */
export const cardArt = (key: string): string => file(key);

export const cardBack = (): string => file("card_back");
