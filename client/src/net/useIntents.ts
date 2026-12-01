// Every player action, as an intent sent to a reducer. The client never decides an outcome: it sends the
// intent, shows a refusal, and waits for the tables to change.

import { notifications } from "@mantine/notifications";
import { useMemo } from "react";
import { useReducer } from "spacetimedb/react";
import { reducers } from "../module_bindings/index.ts";
import { PALETTE } from "../theme.ts";

export interface Intents {
  /** True if the module took it. A refusal has already been shown. */
  setName(name: string): Promise<boolean>;
}

function refused(error: unknown): false {
  const message = error instanceof Error ? error.message : String(error);
  notifications.show({ color: PALETTE.problem, title: "Can't do that", message, autoClose: 2500 });
  return false;
}

export function useIntents(): Intents {
  const setName = useReducer(reducers.setName);
  return useMemo(() => {
    const send = (call: () => Promise<void>): Promise<boolean> => call().then(() => true, refused);
    return {
      setName: (name) => send(() => setName({ name })),
    };
  }, [setName]);
}
