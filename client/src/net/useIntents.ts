// Every player action, as an intent sent to a reducer. The client never decides an outcome: it sends the
// intent, shows a refusal, and waits for the tables to change.

import { notifications } from "@mantine/notifications";
import { useMemo } from "react";
import { useReducer } from "spacetimedb/react";
import { reducers } from "../module_bindings/index.ts";
import type { Job } from "../module_bindings/types.ts";
import { PALETTE } from "../theme.ts";

/** One employee's work, ready to send: the worker, the Intern serving it if any, and what was chosen. */
export interface Order {
  worker: bigint;
  intern: bigint | undefined;
  work: Job;
}

/** Each sends one intent. True if the module took it. A refusal has already been shown. */
export interface Intents {
  setName(name: string): Promise<boolean>;
  hostGame(winTarget: number): Promise<boolean>;
  joinGame(gameId: bigint): Promise<boolean>;
  leaveGame(): Promise<boolean>;
  pickRepresentatives(kind: number): Promise<boolean>;
  setWinTarget(winTarget: number): Promise<boolean>;
  startGame(): Promise<boolean>;
  manage(): Promise<boolean>;
  hire(): Promise<boolean>;
  account(): Promise<boolean>;
  employ(card: bigint): Promise<boolean>;
  stopEmploying(): Promise<boolean>;
  work(order: Order): Promise<boolean>;
  endTurn(): Promise<boolean>;
}

function refused(error: unknown): false {
  const message = error instanceof Error ? error.message : String(error);
  notifications.show({ color: PALETTE.problem, title: "Can't do that", message, autoClose: 2500 });
  return false;
}

export function useIntents(): Intents {
  const setName = useReducer(reducers.setName);
  const hostGame = useReducer(reducers.hostGame);
  const joinGame = useReducer(reducers.joinGame);
  const leaveGame = useReducer(reducers.leaveGame);
  const pickRepresentatives = useReducer(reducers.pickRepresentatives);
  const setWinTarget = useReducer(reducers.setWinTarget);
  const startGame = useReducer(reducers.startGame);
  const manage = useReducer(reducers.manage);
  const hire = useReducer(reducers.hire);
  const account = useReducer(reducers.account);
  const employ = useReducer(reducers.employ);
  const stopEmploying = useReducer(reducers.stopEmploying);
  const work = useReducer(reducers.work);
  const endTurn = useReducer(reducers.endTurn);
  return useMemo(() => {
    const send = (call: () => Promise<void>): Promise<boolean> => call().then(() => true, refused);
    return {
      setName: (name) => send(() => setName({ name })),
      hostGame: (winTarget) => send(() => hostGame({ winTarget })),
      joinGame: (gameId) => send(() => joinGame({ gameId })),
      leaveGame: () => send(() => leaveGame()),
      pickRepresentatives: (pick) => send(() => pickRepresentatives({ pick })),
      setWinTarget: (winTarget) => send(() => setWinTarget({ winTarget })),
      startGame: () => send(() => startGame()),
      manage: () => send(() => manage()),
      hire: () => send(() => hire()),
      account: () => send(() => account()),
      employ: (card) => send(() => employ({ card })),
      stopEmploying: () => send(() => stopEmploying()),
      work: (order) => send(() => work(order)),
      endTurn: () => send(() => endTurn()),
    };
  }, [
    setName,
    hostGame,
    joinGame,
    leaveGame,
    pickRepresentatives,
    setWinTarget,
    startGame,
    manage,
    hire,
    account,
    employ,
    stopEmploying,
    work,
    endTurn,
  ]);
}
