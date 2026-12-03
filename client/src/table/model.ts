// A game's rows as the table screen draws them. Pure, so it is tested in Node (test/model.test.ts).
// It arranges what the tables say and decides nothing.

/** The colours of the chairs, by turn order. A boss's representatives wear theirs on the board. */
export const CHAIR_COLORS = ["#fcc419", "#4dabf7", "#ff6b6b", "#69db7c", "#da77f2", "#ffa94d"] as const;

export const chairColor = (chair: number): string => CHAIR_COLORS[chair % CHAIR_COLORS.length] ?? CHAIR_COLORS[0];

export interface SeatRow {
  /** The player's identity, as hex. */
  id: string;
  chair: number;
  kind: number | undefined;
  resume: number;
}

export interface CompanyRow {
  id: bigint;
  chair: number;
  kind: number;
  ready: boolean;
  /** Joined this turn, so an Intern may serve it. */
  fresh: boolean;
}

export interface RepRow {
  id: bigint;
  kind: number;
  guild: number;
  level: number;
}

export interface Boss {
  id: string;
  chair: number;
  name: string;
  /** The kind whose representatives are theirs. */
  kind: number | undefined;
  resume: number;
  company: CompanyRow[];
  color: string;
  me: boolean;
  online: boolean;
}

/** The bosses by chair, each with their company in a steady order. */
export function bosses(
  seats: readonly SeatRow[],
  company: readonly CompanyRow[],
  players: ReadonlyMap<string, { name: string | undefined; online: boolean }>,
  me: string | undefined,
): Boss[] {
  return [...seats]
    .sort((a, b) => a.chair - b.chair)
    .map((seat) => ({
      id: seat.id,
      chair: seat.chair,
      name: players.get(seat.id)?.name ?? "A boss",
      kind: seat.kind,
      resume: seat.resume,
      company: sorted(company.filter((card) => card.chair === seat.chair)),
      color: chairColor(seat.chair),
      me: seat.id === me,
      online: players.get(seat.id)?.online ?? false,
    }));
}

/** By kind, then by id: an employee keeps its place while others come and go. */
export function sorted<Card extends { id: bigint; kind: number }>(cards: readonly Card[]): Card[] {
  return [...cards].sort((a, b) => a.kind - b.kind || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export interface Pile<Card> {
  kind: number;
  cards: Card[];
}

/** Employees of one kind together, in the order of the kinds. */
export function piles<Card extends { id: bigint; kind: number }>(cards: readonly Card[]): Pile<Card>[] {
  const out: Pile<Card>[] = [];
  for (const card of sorted(cards)) {
    const last = out[out.length - 1];
    if (last && last.kind === card.kind) last.cards.push(card);
    else out.push({ kind: card.kind, cards: [card] });
  }
  return out;
}

export interface Guild {
  /** The guild's kind code: its column. */
  code: number;
  /** Its representatives, the leader first. */
  reps: RepRow[];
  /** The boss whose representative leads it, if a boss has that kind. */
  leader: Boss | undefined;
  /** How many stand under the leader. */
  under: number;
}

/** The board's columns, one a kind, each from the top down. */
export function guilds(reps: readonly RepRow[], all: readonly Boss[], kindCount: number): Guild[] {
  return Array.from({ length: kindCount }, (_, code) => {
    const column = reps.filter((rep) => rep.guild === code).sort((a, b) => b.level - a.level);
    const top = column[0];
    return {
      code,
      reps: column,
      leader: top && all.find((boss) => boss.kind === top.kind),
      under: Math.max(0, column.length - 1),
    };
  });
}

/** The boss whose representatives a kind is, if any. */
export function ownerOf(kind: number, all: readonly Boss[]): Boss | undefined {
  return all.find((boss) => boss.kind === kind);
}

/** Where the representative at `index` of a guild's stack of `count`, from the top, stands, in words. */
export function place(index: number, count: number, guild: string): string {
  if (index === 0) return `Leads the ${guild} guild`;
  if (index === count - 1) return `At the bottom of the ${guild} guild`;
  return `${ordinal(index + 1)} from the top of the ${guild} guild`;
}

function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}
