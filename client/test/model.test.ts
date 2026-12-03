import { expect, test } from "vitest";
import { bosses, chairColor, guilds, piles, place, sorted } from "../src/table/model.ts";

const players = new Map([
  ["aa", { name: "Pat", online: true }],
  ["bb", { name: undefined, online: false }],
]);
const seats = [
  { id: "bb", chair: 1, kind: 4, resume: 3 },
  { id: "aa", chair: 0, kind: 1, resume: 0 },
];
const company = [
  { id: 12n, chair: 0, kind: 5, ready: true, fresh: false },
  { id: 10n, chair: 0, kind: 2, ready: false, fresh: false },
  { id: 11n, chair: 1, kind: 5, ready: false, fresh: false },
  { id: 9n, chair: 0, kind: 5, ready: false, fresh: false },
];

test("bosses come by chair, each with their company in a steady order", () => {
  const all = bosses(seats, company, players, "aa");
  expect(all.map((boss) => [boss.name, boss.me, boss.online])).toEqual([
    ["Pat", true, true],
    ["A boss", false, false],
  ]);
  expect(all[0]?.company.map((card) => card.id)).toEqual([10n, 9n, 12n]);
  expect(all[1]?.company.map((card) => card.id)).toEqual([11n]);
  expect(all[0]?.color).toBe(chairColor(0));
});

test("cards sort by kind then id, and pile by kind", () => {
  expect(sorted(company).map((card) => card.id)).toEqual([10n, 9n, 11n, 12n]);
  expect(piles(company).map((pile) => [pile.kind, pile.cards.length])).toEqual([
    [2, 1],
    [5, 3],
  ]);
});

test("a guild lists its leader first and names the boss it answers to", () => {
  const all = bosses(seats, [], players, "aa");
  const reps = [
    { id: 1n, kind: 1, guild: 1, level: 0 },
    { id: 2n, kind: 1, guild: 1, level: 2 },
    { id: 3n, kind: 7, guild: 1, level: 1 },
    { id: 4n, kind: 7, guild: 7, level: 0 },
  ];
  const board = guilds(reps, all, 10);
  expect(board).toHaveLength(10);
  expect(board[1]?.reps.map((rep) => rep.id)).toEqual([2n, 3n, 1n]);
  expect(board[1]?.leader?.name).toBe("Pat");
  expect(board[1]?.under).toBe(2);
  // Led by a kind no boss picked: nobody's.
  expect(board[7]?.leader).toBeUndefined();
  expect(board[0]).toMatchObject({ reps: [], leader: undefined, under: 0 });
});

test("a representative's place is said from the top of its guild", () => {
  expect(place(0, 3, "Pirate")).toBe("Leads the Pirate guild");
  expect(place(1, 3, "Pirate")).toBe("2nd from the top of the Pirate guild");
  expect(place(2, 3, "Pirate")).toBe("At the bottom of the Pirate guild");
  expect(place(10, 13, "Pirate")).toBe("11th from the top of the Pirate guild");
  expect(place(2, 13, "Pirate")).toBe("3rd from the top of the Pirate guild");
});
