import { cards } from "../catalog";
import type { CardDefinition } from "../types";

import { describePrinting } from "./printing";
import { seekers } from "./registered/seekers";
import { agents } from "./registered/agents";
import { obstacles } from "./registered/obstacles";
import { sources } from "./registered/sources";
import { moments } from "./registered/moments";

// Reviewed cards outside the print-and-play. Only registered games can
// include these. No fallback to a blank card or a third-party face.
const additional = [...seekers, ...agents, ...obstacles, ...sources, ...moments].map(
  describePrinting,
);
const byId = new Map(additional.map((row) => [row.id, row]));

export function implementedCard(id: string): CardDefinition | undefined {
  return Object.hasOwn(cards, id) ? cards[id] : byId.get(id);
}

export function requireImplemented(id: string): CardDefinition {
  const found = implementedCard(id);
  if (!found) throw new RangeError("Unimplemented printing: " + id);
  return found;
}

export function implementedCards(registered = true) {
  return registered ? [...Object.values(cards), ...additional] : Object.values(cards);
}
