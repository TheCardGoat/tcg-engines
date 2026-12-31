import type { RegistrationCard } from "./cards/reference";
import records from "./cards/prime-collective.json";
import { implementedCard } from "./cards/implemented";
import { dealMatch } from "./flow";
import type { GameState, Seat } from "./types";

// A separate entry point keeps unimplemented printings out of starter matches.
export const registrationCards: ReadonlyMap<string, RegistrationCard> = new Map(
  records.map((row) => {
    const { type } = row;
    if (
      type !== "agent" &&
      type !== "seeker" &&
      type !== "obstacle" &&
      type !== "source" &&
      type !== "moment"
    )
      throw new Error("Unknown Hubworld card type " + type);
    return [row.id, { ...row, type }];
  }),
);
export { type RegistrationCard } from "./cards/reference";

export type DeckFormat = { mode: "constructed" } | { mode: "draft"; pool: readonly string[] };
export interface RegistrationIssue {
  rule: "unknown" | "size" | "seekers" | "agents" | "copies" | "affiliation" | "pool";
  id?: string;
}
function frequencies(keys: readonly string[]) {
  const values = new Map<string, number>();
  for (const key of keys) values.set(key, (values.get(key) ?? 0) + 1);
  return values;
}

/** Rulebook pp. 24–25. List includes the seeker. Registration and implementation
 * status are independent so an unsupported printing never becomes a blank card. */
export function inspectDeck(ids: readonly string[], format: DeckFormat = { mode: "constructed" }) {
  const issues: RegistrationIssue[] = [];
  const selected: RegistrationCard[] = [];
  const pending = new Set<string>();
  for (const id of ids) {
    const row = registrationCards.get(id);
    if (!row) {
      issues.push({ rule: "unknown", id });
      continue;
    }
    if (!implementedCard(id)) pending.add(id);
    selected.push(row);
  }
  if (ids.length !== 37) issues.push({ rule: "size" });
  const seekers = selected.filter((card) => card.type === "seeker");
  const agents = selected.filter((card) => card.type === "agent");
  if (seekers.length !== 1) issues.push({ rule: "seekers" });
  if (agents.length !== 6) issues.push({ rule: "agents" });
  if (format.mode === "draft") {
    const pool = frequencies(format.pool);
    if (format.pool.length !== 44 || format.pool.some((id) => !registrationCards.has(id)))
      issues.push({ rule: "pool" });
    for (const [id, n] of frequencies(ids))
      if (n > (pool.get(id) ?? 0)) issues.push({ rule: "pool", id });
  } else {
    const support = frequencies(agents.map((card) => card.affiliation));
    const seen = new Map<string, number>();
    for (const row of selected) {
      const agent = row.type === "agent";
      if (!agent && (support.get(row.affiliation) ?? 0) < (row.pips ?? 0))
        issues.push({ rule: "affiliation", id: row.id });
      if (row.type === "seeker") continue;
      const title = agent ? JSON.stringify([row.name, row.subtitle]) : row.name;
      const n = (seen.get(title) ?? 0) + 1;
      seen.set(title, n);
      if (n === (agent ? 2 : 3)) issues.push({ rule: "copies", id: row.id });
    }
  }
  return { issues, pending: [...pending] };
}

export interface RegisteredDeck {
  ids: readonly string[];
  format?: DeckFormat;
}

export function createRegisteredGame(
  decks: readonly [RegisteredDeck, RegisteredDeck],
  options: { seed?: number; firstPlayer?: Seat } = {},
): GameState {
  if ((decks[0].format?.mode ?? "constructed") !== (decks[1].format?.mode ?? "constructed"))
    throw new RangeError("Both players must register for the same format");
  const ready = (deck: RegisteredDeck) => {
    const { issues, pending } = inspectDeck(deck.ids, deck.format);
    if (issues.length)
      throw new RangeError("Illegal registration: " + issues.map((i) => i.rule).join(", "));
    if (pending.length) throw new RangeError("Unimplemented printing: " + pending.join(", "));
    const seeker = deck.ids.find((id) => registrationCards.get(id)?.type === "seeker")!;
    return {
      name: registrationCards.get(seeker)!.name,
      seeker,
      cards: deck.ids.filter((id) => id !== seeker),
    };
  };
  return { ...dealMatch([ready(decks[0]), ready(decks[1])], options), cardPool: "registered" };
}
