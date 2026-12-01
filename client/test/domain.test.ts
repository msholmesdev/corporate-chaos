// The browser's copy of `domain` gives the answers `server/domain`'s own tests pin.
import { readFileSync } from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { initSync } from "../src/domain-wasm/domain_wasm.js";
import { cleanName, nameMax, nameProblem } from "../src/domain/domain.ts";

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
