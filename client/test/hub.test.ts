// The hub's rows as the screen shows them.
import { expect, test } from "vitest";
import { type FriendRow, friendLines, GAME, inviteLines, looksLikeCode } from "../src/hub/hub.ts";

const friend = (over: Partial<FriendRow>): FriendRow => ({
  id: "a",
  name: "Ada",
  code: "K7QM3XPA",
  online: true,
  game: "",
  database: "",
  matchId: undefined,
  ...over,
});

test("a friend says where they are, online ones first", () => {
  const lines = friendLines(
    [
      friend({ id: "z", name: "Zed", online: false }),
      friend({ id: "b", name: "Bo", game: "Claim Jumpers", database: "clanker-rts" }),
      friend({ id: "c", name: "Cy", game: GAME, database: "corporate-chaos", matchId: 7n }),
      friend({ id: "d", name: "Di", game: GAME, database: "corporate-chaos", matchId: 3n }),
      friend({ id: "e", name: "" }),
    ],
    "corporate-chaos",
    7n,
  );
  expect(lines.map((line) => [line.name, line.where, line.invitable])).toEqual([
    ["Bo", "Playing Claim Jumpers", true],
    ["Cy", "At your table", false],
    ["Di", "At a table", true],
    ["Friend K7QM3XPA", "Online", true],
    ["Zed", "Offline", false],
  ]);
});

test("nobody is invitable when this player sits at no table in its lobby", () => {
  expect(friendLines([friend({})], "corporate-chaos", undefined)[0]?.invitable).toBe(false);
});

test("an invite to this game's database can be joined, one to another game says where", () => {
  const lines = inviteLines(
    [
      { id: 1n, name: "Ada", game: GAME, database: "corporate-chaos", matchId: 4n, made: 10 },
      { id: 2n, name: "", game: "Claim Jumpers", database: "clanker-rts", matchId: 9n, made: 20 },
      { id: 3n, name: "Bo", game: GAME, database: "corporate-chaos-test", matchId: 5n, made: 5 },
    ],
    "corporate-chaos",
  );
  expect(lines.map((line) => [line.text, line.table])).toEqual([
    ["A friend invites you to Claim Jumpers: open it from the launcher", undefined],
    ["Ada invites you to their table", 4n],
    ["Bo invites you to Corporate Chaos: open it from the launcher", undefined],
  ]);
});

test("a friend code is eight letters or digits, however it is typed", () => {
  expect(looksLikeCode("K7QM-3XPA")).toBe(true);
  expect(looksLikeCode(" k7qm 3xpa ")).toBe(true);
  expect(looksLikeCode("K7QM-3XP")).toBe(false);
});
