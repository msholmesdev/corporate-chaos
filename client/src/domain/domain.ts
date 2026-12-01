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
