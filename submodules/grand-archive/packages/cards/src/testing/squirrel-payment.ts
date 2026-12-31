import type { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";

/** Pay with known filler cards, leaving the other cards available for play. */
export function squirrelPayment(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
