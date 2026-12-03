import { expect, test } from "vitest";
import {
  IDLE,
  begin,
  chooseBoard,
  chooseOther,
  clickBoss,
  clickCompany,
  clickGuild,
  clickNewcomer,
  clickRep,
  clickResume,
  prompt,
  type Outcome,
  type Selection,
} from "../src/table/selection.ts";

const who = { worker: 7n, intern: undefined };

function next(outcome: Outcome): Selection {
  if (!("next" in outcome)) throw new Error("expected more to point at");
  return outcome.next;
}

test("work that asks nothing is sent at once", () => {
  expect(begin("gold_digger", who)).toEqual({ send: { ...who, work: { tag: "GetRichQuick" } } });
  expect(begin("farmer", who)).toEqual({ send: { ...who, work: { tag: "PlantAndWater" } } });
  expect(begin("lawyer", who)).toEqual({ send: { ...who, work: { tag: "Loophole" } } });
});

test("a gamer takes the board or hires", () => {
  const either = next(begin("gamer", who));
  expect(prompt(either)).toBe("Level up a representative, or hire 1?");
  expect(chooseOther(either)).toEqual({ send: { ...who, work: { tag: "Recruit" } } });
  const board = chooseBoard(either);
  expect(board).toMatchObject({ stage: "rep", direction: "up" });
  expect(clickRep(board, 3n)).toEqual({ send: { ...who, work: { tag: "LevelUp", value: 3n } } });
});

test("a karen takes the board or employs", () => {
  const either = next(begin("karen", who));
  expect(chooseOther(either)).toEqual({ send: { ...who, work: { tag: "Complain" } } });
  expect(clickRep(chooseBoard(either), 3n)).toEqual({ send: { ...who, work: { tag: "Demote", value: 3n } } });
});

test("a taxi driver wants two guilds, and the same one twice starts over", () => {
  const from = next(begin("taxi", who));
  const to = next(clickGuild(from, 4));
  expect(to).toMatchObject({ stage: "to", from: 4 });
  expect(next(clickGuild(to, 4))).toMatchObject({ stage: "from" });
  expect(clickGuild(to, 9)).toEqual({ send: { ...who, work: { tag: "Drive", value: { from: 4, to: 9 } } } });
});

test("a pirate wants an employee of another company", () => {
  const plunder = next(begin("pirate", who));
  expect(clickCompany(plunder, 55n)).toEqual({ send: { ...who, work: { tag: "Plunder", value: 55n } } });
});

test("a politician wants a gift, then a boss", () => {
  const give = next(begin("politician", who));
  const boss = next(clickResume(give, 20n));
  expect(prompt(boss)).toContain("trade with");
  expect(clickBoss(boss, 2)).toEqual({ send: { ...who, work: { tag: "Negotiate", value: { give: 20n, from: 2 } } } });
});

test("a thief wants a boss", () => {
  const boss = next(begin("thief", who));
  expect(prompt(boss)).toContain("rob");
  expect(clickBoss(boss, 1)).toEqual({ send: { ...who, work: { tag: "Rob", value: 1 } } });
});

test("an intern serves someone new to the company, who then asks their own questions", () => {
  const coffee = next(begin("intern", who));
  expect(coffee).toEqual({ stage: "coffee", intern: 7n });
  expect(prompt(coffee)).toContain("joined your company");
  const old = { id: 30n, key: "gold_digger", fresh: false };
  expect(clickNewcomer(coffee, old)).toEqual({ next: coffee });
  expect(clickResume(coffee, 30n)).toEqual({ next: coffee });
  expect(clickNewcomer(coffee, { ...old, fresh: true })).toEqual({
    send: { worker: 30n, intern: 7n, work: { tag: "GetRichQuick" } },
  });
  const from = next(clickNewcomer(coffee, { id: 31n, key: "taxi", fresh: true }));
  expect(from).toEqual({ stage: "from", worker: 31n, intern: 7n });
  expect(clickGuild(next(clickGuild(from, 0)), 1)).toEqual({
    send: { worker: 31n, intern: 7n, work: { tag: "Drive", value: { from: 0, to: 1 } } },
  });
  // The rules refuse an Intern serving an Intern, so pointing at one ends the pointing.
  expect(clickNewcomer(coffee, { id: 32n, key: "intern", fresh: true })).toEqual({ next: IDLE });
});

test("a click that isn't being asked for changes nothing", () => {
  const plunder = next(begin("pirate", who));
  expect(clickRep(plunder, 1n)).toEqual({ next: plunder });
  expect(clickGuild(plunder, 1)).toEqual({ next: plunder });
  expect(clickBoss(plunder, 1)).toEqual({ next: plunder });
  expect(clickCompany(IDLE, 1n)).toEqual({ next: IDLE });
  expect(prompt(IDLE)).toBeUndefined();
});
