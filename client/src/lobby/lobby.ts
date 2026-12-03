// The list of tables from the game and seat rows. Pure, so it is tested in Node (test/lobby.test.ts).

export interface GameRow {
  id: bigint;
  name: string;
  /** The host's identity, as hex. */
  host: string;
  phase: "Lobby" | "Playing" | "Over";
}

export interface Office {
  id: bigint;
  name: string;
  bosses: number;
  /** Still in its lobby with a chair free. */
  open: boolean;
  /** "Waiting for bosses", "Full" or "In play". */
  status: string;
}

/** The tables to list: the ones to join first, then the rest, each group newest first. A game that is over is
 * only its last bosses reading the board, so it isn't listed. */
export function offices(
  games: readonly GameRow[],
  seatsByGame: ReadonlyMap<bigint, number>,
  maxBosses: number,
): Office[] {
  return games
    .filter((game) => game.phase !== "Over")
    .map((game) => {
      const bosses = seatsByGame.get(game.id) ?? 0;
      const open = game.phase === "Lobby" && bosses < maxBosses;
      const status = open ? "Waiting for bosses" : game.phase === "Lobby" ? "Full" : "In play";
      return { id: game.id, name: game.name, bosses, open, status };
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || (a.id < b.id ? 1 : -1));
}

/** How many bosses sit at each game. */
export function countSeats(seats: readonly { gameId: bigint }[]): Map<bigint, number> {
  const counts = new Map<bigint, number>();
  for (const seat of seats) counts.set(seat.gameId, (counts.get(seat.gameId) ?? 0) + 1);
  return counts;
}
