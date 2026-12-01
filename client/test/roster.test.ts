import { expect, test } from "vitest";
import { rosterCount, rosterLines } from "../src/roster/roster.ts";

const rows = [
  { id: "aa01", name: "Zed", connections: 0 },
  { id: "bb02", name: undefined, connections: 1 },
  { id: "cc03", name: "Amy", connections: 2 },
  { id: "dd04", name: "Me", connections: 1 },
  { id: "ee05", name: "Bob", connections: 0 },
];

test("you first, then online, then by name, the unnamed last in each", () => {
  const lines = rosterLines(rows, "dd04");
  expect(lines.map((line) => line.label)).toEqual(["Me", "Amy", "New hire bb02", "Bob", "Zed"]);
  expect(lines[0]).toMatchObject({ me: true, online: true, named: true });
  expect(lines[2]).toMatchObject({ me: false, online: true, named: false });
});

test("no identity yet marks nobody", () => {
  expect(rosterLines(rows, undefined).some((line) => line.me)).toBe(false);
});

test("counts who is online", () => {
  expect(rosterCount(rosterLines(rows, "dd04"))).toBe("3 online of 5");
});
