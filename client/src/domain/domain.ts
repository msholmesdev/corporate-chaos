// The module's own rules in the browser: `server/domain` compiled to WebAssembly by `npm run domain`, so the
// client gives the server's answer before it asks. `loadDomain()` runs once before the app renders. Wrappers
// only: a rule is written in Rust, in `server/domain`, and nowhere else.

import init, * as wasm from "../domain-wasm/domain_wasm.js";

export async function loadDomain(): Promise<void> {
  await init();
}

/** The name as the module would store it, or undefined if it would refuse. */
export const cleanName = (raw: string): string | undefined => wasm.clean_name(raw);

/** Why the module would refuse the name, or undefined if it would take it. */
export const nameProblem = (raw: string): string | undefined => wasm.name_problem(raw);

/** The most characters a name has. */
export const nameMax = (): number => wasm.name_max();

/** An employee as the rules describe it. A guild is a kind too: its column on the board is the kind's code. */
export interface Kind {
  /** What the tables carry. */
  code: number;
  /** "Gold Digger". */
  name: string;
  /** "gold_digger": names its art, and tells the client which targets its work asks for. */
  key: string;
  /** "Get rich quick". */
  ability: string;
  /** What its work does, as the card says it. */
  text: string;
  /** "Hire 2": the work in a few words, for the face of a card. */
  brief: string;
  /** Whether a Pirate may take one from a company. */
  plunderable: boolean;
}

let allKinds: readonly Kind[] | undefined;

/** Every kind, by code. */
export function kinds(): readonly Kind[] {
  allKinds ??= Array.from({ length: wasm.kind_count() }, (_, code) => ({
    code,
    name: wasm.kind_name(code) ?? "",
    key: wasm.kind_key(code) ?? "",
    ability: wasm.kind_ability(code) ?? "",
    text: wasm.kind_text(code) ?? "",
    brief: wasm.kind_brief(code) ?? "",
    plunderable: wasm.plunderable(code),
  }));
  return allKinds;
}

/** The kind with this code. A code the rules don't know is a bug in the module, not a state to draw. */
export function kind(code: number): Kind {
  const found = kinds()[code];
  if (!found) throw new Error(`No employee has the code ${code}`);
  return found;
}

/** Why a game with these picks, one a boss, can't start, or undefined if it can. */
export const startProblem = (picks: readonly (number | undefined)[]): string | undefined =>
  wasm.start_problem(Int16Array.from(picks, (pick) => pick ?? -1));

/** The numbers of the rules that a screen says out loud. */
export const limits = () => ({
  minBosses: wasm.min_bosses(),
  maxBosses: wasm.max_bosses(),
  winTargetMin: wasm.win_target_min(),
  winTargetMax: wasm.win_target_max(),
  winTargetDefault: wasm.win_target_default(),
  hrHires: wasm.hr_hires(),
  accountingEmploys: wasm.accounting_employs(),
});
