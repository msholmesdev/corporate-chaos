// The Clanker account's tokens, read as every Clanker program reads them.
import { expect, test } from "vitest";
import {
  CLANKER,
  heldOf,
  providerFor,
  signInAddress,
  stateOf,
  TEST,
  tokensOf,
  wantsRefresh,
} from "../src/account/tokens.ts";

const jwt = (claims: object) => {
  const payload = btoa(JSON.stringify(claims)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `x.${payload}.y`;
};
const clanker = { iss: CLANKER.issuer, aud: CLANKER.client, sub: "user_ada", exp: 1000 };

test("a game finds the page's sign-in two folders up, and never above the root", () => {
  expect(signInAddress("https://msholmesdev.github.io/clanker-games/play/corporate-chaos/", false)).toBe(
    "https://msholmesdev.github.io/clanker-games/signin/",
  );
  expect(signInAddress("https://msholmesdev.github.io/clanker-games/play/corporate-chaos/index.html#x", true)).toBe(
    "https://msholmesdev.github.io/clanker-games/signin/?issuer=test",
  );
  expect(signInAddress("http://localhost:5190/", true)).toBe("http://localhost:5190/signin/?issuer=test");
});

test("a server on this machine signs in with the test issuer, any other with SpacetimeAuth", () => {
  expect(providerFor("ws://localhost:3000")).toBe(TEST);
  expect(providerFor("ws://127.0.0.1:3000")).toBe(TEST);
  expect(providerFor("wss://maincloud.spacetimedb.com")).toBe(CLANKER);
  expect(providerFor("wss://localhost.example.com")).toBe(CLANKER);
});

test("the tokens kept are read only if they are the Clanker client's", () => {
  const held = { id_token: jwt(clanker), refresh_token: "r", expires: 1000, subject: "user_ada" };
  expect(heldOf(JSON.stringify(held), CLANKER)?.subject).toBe("user_ada");
  expect(heldOf(null, CLANKER)).toBeUndefined();
  expect(() => heldOf("{", CLANKER)).toThrow("damaged");
  const other = { ...held, id_token: jwt({ ...clanker, aud: "client_other" }) };
  expect(() => heldOf(JSON.stringify(other), CLANKER)).toThrow("another app");
});

test("a token is used until a minute before its end, and refreshed in its last five", () => {
  const held = { id_token: "t", refresh_token: "r", expires: 1000, subject: "s" };
  expect(stateOf(held, 900)).toEqual({ kind: "ready", token: "t", subject: "s" });
  expect(wantsRefresh(held, 699)).toBe(false);
  expect(wantsRefresh(held, 700)).toBe(true);
  expect(stateOf(held, 950)).toEqual({ kind: "refreshing" });
  expect(stateOf({ ...held, refresh_token: null }, 950).kind).toBe("signedOut");
  expect(stateOf(undefined, 0, "why")).toEqual({ kind: "signedOut", why: "why" });
});

test("the token endpoint's answer is checked, and a refresh keeps its token when given none", () => {
  const ok = tokensOf(200, { id_token: jwt(clanker) }, CLANKER, "kept");
  expect(ok).toEqual({ ok: { id_token: jwt(clanker), refresh_token: "kept", expires: 1000, subject: "user_ada" } });
  expect(tokensOf(400, { error: "invalid_grant" }, CLANKER, null)).toEqual({
    refused: "the sign-in service said invalid_grant",
  });
  expect(tokensOf(503, {}, CLANKER, null)).toEqual({ unreachable: "the sign-in service answered 503" });
  expect(tokensOf(200, { id_token: jwt({ ...clanker, iss: TEST.issuer }) }, CLANKER, null)).toEqual({
    refused: "the ID token is for another app",
  });
});
