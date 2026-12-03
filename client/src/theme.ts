// The Mantine theme. Colors on screen come from PALETTE's roles, never a raw Mantine color name in a component.
// The chairs' colours, which follow a boss around the table, are in table/model.ts.

import { createTheme } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "yellow",
  defaultRadius: "md",
});

export const PALETTE = {
  online: "teal",
  offline: "gray",
  problem: "red",
} as const;
