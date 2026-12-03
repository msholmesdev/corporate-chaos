import { expect, test } from "vitest";
import { countSeats, offices } from "../src/lobby/lobby.ts";

test("tables to join come first, then the rest, each newest first, and none that is over", () => {
  const games = [
    { id: 1n, name: "Old", host: "aa", phase: "Lobby" as const },
    { id: 2n, name: "Playing", host: "bb", phase: "Playing" as const },
    { id: 3n, name: "Full", host: "cc", phase: "Lobby" as const },
    { id: 4n, name: "New", host: "dd", phase: "Lobby" as const },
    { id: 5n, name: "Done", host: "ee", phase: "Over" as const },
  ];
  const seats = countSeats([{ gameId: 1n }, { gameId: 3n }, { gameId: 3n }, { gameId: 4n }]);
  expect(offices(games, seats, 2).map((office) => [office.name, office.bosses, office.open, office.status])).toEqual([
    ["New", 1, true, "Waiting for bosses"],
    ["Old", 1, true, "Waiting for bosses"],
    ["Full", 2, false, "Full"],
    ["Playing", 0, false, "In play"],
  ]);
});
