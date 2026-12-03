// A row of cards that overlaps when it runs out of room instead of wrapping or shrinking them.

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import classes from "./table.module.css";

export interface FanItem {
  key: string;
  card: ReactNode;
}

export function Fan({ items, cardWidth }: { items: readonly FanItem[]; cardWidth: number }) {
  return (
    <div className={classes.fan}>
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item) => (
          <motion.div
            key={item.key}
            layout
            className={classes.fanSlot}
            // The slot gives way down to a sliver; the card inside keeps its width and lies over the next.
            style={{ maxWidth: cardWidth + 6, flexBasis: cardWidth + 6 }}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
          >
            {item.card}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
