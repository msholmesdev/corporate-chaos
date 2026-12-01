// Providers: Mantine (theme, notifications) and the SpacetimeDB connection.

import { MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { useMemo } from "react";
import { SpacetimeDBProvider } from "spacetimedb/react";
import { App } from "./App.tsx";
import { connectionBuilder } from "./net/connection.ts";
import { theme } from "./theme.ts";

export function Root() {
  const builder = useMemo(() => connectionBuilder(), []);
  return (
    <MantineProvider theme={theme} forceColorScheme="dark">
      <Notifications position="top-center" />
      <SpacetimeDBProvider connectionBuilder={builder}>
        <App />
      </SpacetimeDBProvider>
    </MantineProvider>
  );
}
