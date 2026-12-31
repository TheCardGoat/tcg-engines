import { expect } from "vitest";
import type {
  GrandArchiveTestEngine,
  GrandArchiveCardInstanceRef,
} from "@tcg/grand-archive-engine/testing";
import { answerDecision } from "./decisions.ts";

/** Check each rejected announcement against the same pending trigger, then submit a legal one. */
export function announceTrigger(
  game: GrandArchiveTestEngine,
  chosen: readonly GrandArchiveCardInstanceRef[],
  invalid: readonly (readonly GrandArchiveCardInstanceRef[])[] = [],
  binding = "target-1",
) {
  const announce = (cards: readonly GrandArchiveCardInstanceRef[]) =>
    answerDecision(game, "announce-triggered-ability", {
      targets: { [binding]: cards.map((c) => c.objectId) },
    });
  expect(game.state.decision?.kind).toBe("announce-triggered-ability");
  const before = game.state;
  for (const cards of invalid) {
    expect(() => announce(cards)).toThrow();
    expect(game.state).toEqual(before);
  }
  announce(chosen);
}
