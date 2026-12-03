// What the boss is in the middle of pointing at. Putting an employee to work can take a few clicks: a Taxi
// Driver wants two guilds, a Politician a gift and a boss. This is that conversation as a value, with no
// React in it, so it is tested in Node (test/selection.test.ts).
//
// Nothing here is a rule. It gathers what a work asks for, by the kind's key, and the module decides.

import type { Order } from "../net/useIntents.ts";

/** Who is being put to work: an employee, and the Intern serving it when it is new to the company. */
export interface Worker {
  worker: bigint;
  intern: bigint | undefined;
}

export type Selection =
  | { stage: "idle" }
  /** An Intern was clicked: which employee new to the company gets the coffee? */
  | { stage: "coffee"; intern: bigint }
  /** A Gamer or a Karen: the board, or the other thing? */
  | ({ stage: "either"; key: "gamer" | "karen" } & Worker)
  /** Click a representative to move it. */
  | ({ stage: "rep"; direction: "up" | "down" } & Worker)
  /** Taxi Driver: click the guild to drive from. */
  | ({ stage: "from" } & Worker)
  /** Taxi Driver: click the guild to drive to. */
  | ({ stage: "to"; from: number } & Worker)
  /** Pirate: click an employee in another company. */
  | ({ stage: "plunder" } & Worker)
  /** Politician: click the employee in your resume to give away. */
  | ({ stage: "give" } & Worker)
  /** Click a boss: to rob, or to trade `give` with. */
  | ({ stage: "boss"; give: bigint | undefined } & Worker);

export const IDLE: Selection = { stage: "idle" };

/** A click's outcome: more to point at, or an order to send. */
export type Outcome = { next: Selection } | { send: Order };

const send = (who: Worker, work: Order["work"]): Outcome => ({ send: { ...who, work } });

/** An employee was clicked to work: the first question its kind asks, or its order if it asks nothing. */
export function begin(key: string, who: Worker): Outcome {
  switch (key) {
    case "gold_digger":
      return send(who, { tag: "GetRichQuick" });
    case "farmer":
      return send(who, { tag: "PlantAndWater" });
    case "lawyer":
      return send(who, { tag: "Loophole" });
    case "gamer":
    case "karen":
      return { next: { stage: "either", key, ...who } };
    case "taxi":
      return { next: { stage: "from", ...who } };
    case "pirate":
      return { next: { stage: "plunder", ...who } };
    case "politician":
      return { next: { stage: "give", ...who } };
    case "thief":
      return { next: { stage: "boss", give: undefined, ...who } };
    case "intern":
      // An Intern serving an Intern is refused by the rules, so the question is never asked twice.
      return { next: who.intern === undefined ? { stage: "coffee", intern: who.worker } : IDLE };
    default:
      return { next: IDLE };
  }
}

const who = (selection: Worker): Worker => ({ worker: selection.worker, intern: selection.intern });

/** A Gamer or a Karen takes the board. */
export function chooseBoard(selection: Selection): Selection {
  if (selection.stage !== "either") return selection;
  return { stage: "rep", direction: selection.key === "gamer" ? "up" : "down", ...who(selection) };
}

/** A Gamer hires, a Karen employs. */
export function chooseOther(selection: Selection): Outcome {
  if (selection.stage !== "either") return { next: selection };
  return send(who(selection), { tag: selection.key === "gamer" ? "Recruit" : "Complain" });
}

export function clickRep(selection: Selection, rep: bigint): Outcome {
  if (selection.stage !== "rep") return { next: selection };
  return send(who(selection), { tag: selection.direction === "up" ? "LevelUp" : "Demote", value: rep });
}

export function clickGuild(selection: Selection, guild: number): Outcome {
  if (selection.stage === "from") return { next: { stage: "to", from: guild, ...who(selection) } };
  if (selection.stage === "to") {
    // The same guild again takes the first click back.
    if (guild === selection.from) return { next: { stage: "from", ...who(selection) } };
    return send(who(selection), { tag: "Drive", value: { from: selection.from, to: guild } });
  }
  return { next: selection };
}

/** An employee of another company was clicked. */
export function clickCompany(selection: Selection, card: bigint): Outcome {
  if (selection.stage !== "plunder") return { next: selection };
  return send(who(selection), { tag: "Plunder", value: card });
}

/** An employee of your own resume was clicked, while it wasn't being employed. */
export function clickResume(selection: Selection, card: bigint): Outcome {
  if (selection.stage === "give") return { next: { stage: "boss", give: card, ...who(selection) } };
  return { next: selection };
}

/** An employee of your own company was clicked while an Intern waits to serve: a new one takes the coffee. */
export function clickNewcomer(selection: Selection, card: { id: bigint; key: string; fresh: boolean }): Outcome {
  if (selection.stage === "coffee" && card.fresh) return begin(card.key, { worker: card.id, intern: selection.intern });
  return { next: selection };
}

/** Another boss was clicked, by chair. */
export function clickBoss(selection: Selection, chair: number): Outcome {
  if (selection.stage !== "boss") return { next: selection };
  if (selection.give === undefined) return send(who(selection), { tag: "Rob", value: chair });
  return send(who(selection), { tag: "Negotiate", value: { give: selection.give, from: chair } });
}

/** What to tell the boss to do next, or nothing when there is nothing in hand. */
export function prompt(selection: Selection): string | undefined {
  switch (selection.stage) {
    case "idle":
      return undefined;
    case "coffee":
      return "Bring coffee: pick an employee who joined your company this turn.";
    case "either":
      return selection.key === "gamer"
        ? "Level up a representative, or hire 1?"
        : "Demote a representative, or employ 1?";
    case "rep":
      return selection.direction === "up"
        ? "Level up: pick a representative to move up 1."
        : "Demote: pick a representative to move down 1.";
    case "from":
      return "Drive: pick the guild whose lowest representative gets in.";
    case "to":
      return "Drive: pick the guild they get out at, at the bottom.";
    case "plunder":
      return "Plunder: pick an employee in another company. Not a Pirate.";
    case "give":
      return "Negotiate: pick the employee in your resume to give away.";
    case "boss":
      return selection.give === undefined
        ? "Rob: pick the boss to rob."
        : "Negotiate: pick the boss to trade with, 1 for 2 of theirs.";
  }
}
