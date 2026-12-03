// The Mantine theme. Colors on screen come from PALETTE's roles, never a raw Mantine color name in a component.
// The chairs' colours, which follow a boss around the table, are in table/model.ts.

import { createTheme, Tooltip } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "yellow",
  defaultRadius: "md",
  components: {
    // Dark, so a kind's colour and a yellow hint read on it.
    Tooltip: Tooltip.extend({
      defaultProps: { color: "dark.8" },
      styles: {
        tooltip: {
          border: "1px solid var(--mantine-color-dark-4)",
          boxShadow: "0 4px 14px rgb(0 0 0 / 55%)",
          color: "var(--mantine-color-gray-1)",
        },
        arrow: { border: "1px solid var(--mantine-color-dark-4)" },
      },
    }),
  },
});

export const PALETTE = {
  online: "teal",
  offline: "gray",
  problem: "red",
} as const;
