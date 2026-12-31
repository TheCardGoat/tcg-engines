import type { DeckList } from "../../../packages/engine/src/index.ts";

/** Minimal legal duel fixture (relaxed createTestGame rules) shared by the
 * bridge tests. Legend/champion and domains mirror the engine's own headless
 * fixture so every id is a known-good combination. */
const copies = (ids: readonly string[], times = 2): string[] =>
  ids.flatMap((id) => Array<string>(times).fill(id));

export const tinyDeck: DeckList = {
  legend: "ogs-023-024",
  champion: "ogs-007-024",
  main: copies(["ogn-210-298", "ogn-136-298", "ogn-137-298", "ogn-142-298"], 2),
  runes: copies(["ogn-126-298", "ogn-214-298"]),
  battlefields: ["ogn-294-298", "ogn-295-298"],
};

/** One card unique to this side so hidden-information leaks are detectable. */
export const tinyDeckUniqueSide: DeckList = {
  ...tinyDeck,
  main: ["ogn-154-298", ...tinyDeck.main.slice(1)],
};
