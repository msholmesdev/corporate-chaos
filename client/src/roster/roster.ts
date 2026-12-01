// The roster's lines from the player rows. Pure, so it is tested in Node (test/roster.test.ts).

/** What the roster reads of a player row, its identity as hex. */
export interface RosterRow {
  id: string;
  name: string | undefined;
  connections: number;
}

export interface RosterLine {
  id: string;
  /** What to call them: their name, or a stand-in until they pick one. */
  label: string;
  named: boolean;
  online: boolean;
  me: boolean;
}

/** You first, then who is online, then by name, the unnamed last. */
export function rosterLines(rows: readonly RosterRow[], me: string | undefined): RosterLine[] {
  const lines = rows.map((row) => ({
    id: row.id,
    label: row.name ?? `New hire ${row.id.slice(-4)}`,
    named: row.name !== undefined,
    online: row.connections > 0,
    me: row.id === me,
  }));
  const rank = (line: RosterLine) => (line.me ? 0 : line.online ? 1 : 2) * 2 + (line.named ? 0 : 1);
  return lines.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
}

/** "3 online of 12". */
export function rosterCount(lines: readonly RosterLine[]): string {
  return `${lines.filter((line) => line.online).length} online of ${lines.length}`;
}
