// The browser's copy of `domain` gives the answers `server/domain`'s own tests pin.
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { initSync } from "../src/domain-wasm/domain_wasm.js";
import { cleanName, kind, kinds, limits, nameMax, nameProblem, startProblem } from "../src/domain/domain.ts";

beforeAll(() => {
  initSync({ module: readFileSync(new URL("../src/domain-wasm/domain_wasm_bg.wasm", import.meta.url)) });
});

test("a name is cleaned as the module cleans it", () => {
  expect(cleanName("  Pat \t from\nAccounts ")).toBe("Pat from Accounts");
  expect(nameProblem("Pat")).toBeUndefined();
});

test("a refusal says why, in the module's words", () => {
  expect(cleanName("P")).toBeUndefined();
  expect(nameProblem("P")).toBe("A name has at least 2 characters");
  expect(nameProblem("x".repeat(nameMax() + 1))).toBe(`A name has at most ${nameMax()} characters`);
});

test("the kinds come from the module's rules", () => {
  expect(kinds()).toHaveLength(10);
  expect(kind(1)).toMatchObject({ name: "Pirate", key: "pirate", ability: "Plunder", plunderable: false });
  expect(kind(8)).toMatchObject({ name: "Taxi Driver", key: "taxi", plunderable: true });
  expect(kind(0).brief).toBe("Hire 2");
  expect(() => kind(10)).toThrow();
});

test("a game starts once two bosses have each picked", () => {
  expect(startProblem([4])).toBe("A game needs at least 2 bosses");
  expect(startProblem([4, undefined])).toBe("Every boss picks their representatives first");
  expect(startProblem([4, 7])).toBeUndefined();
  expect(limits()).toMatchObject({ minBosses: 2, maxBosses: 6, winTargetDefault: 10, hrHires: 3 });
});
