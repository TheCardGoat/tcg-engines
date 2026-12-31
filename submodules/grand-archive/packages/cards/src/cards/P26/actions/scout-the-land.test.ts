import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { scoutTheLand } from "./scout-the-land.ts";
import { it, expect } from "vitest";

/** @covers u68a4mwrg3-a1 */
for (const count of [0, 1, 2, 4, 7])
  it(`privately orders exactly the available top four, then draws the new first card, deck=${count}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(scoutTheLand, {
      reserve: 3,
      zones: { hand: [scoutTheLand], "main-deck": copies(count) },
    });
    const deck = p.zone("main-deck"),
      seen = deck.slice(0, 4),
      reordered = [...seen].reverse();
    activateFor(scoutTheLand, 2);
    passEffectsStack(game);
    expect(
      game.state.eventHistory.flatMap((e) =>
        e.type === "cards-looked-at" && e.playerId === p.id ? e.objectIds : [],
      ),
    ).toEqual(seen.map((r) => r.objectId));
    expect(game.state.eventHistory.filter((e) => e.type === "card-revealed")).toHaveLength(0);
    if (count > 1) {
      for (const invalid of [
        seen.slice(1),
        [...seen.slice(1), seen[1]!],
        ...(deck[4] ? [[...seen.slice(1), deck[4]]] : []),
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            invalid.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        reordered.map((r) => r.objectId),
      );
      passEffectsStack(game);
    }
    expect(game.state.winnerIds).toEqual(count ? [] : [q.id]);
    if (reordered[0]) expect(object(reordered[0]).zone).toBe("hand");
    expect(p.zone("main-deck")).toEqual([...reordered.slice(1), ...deck.slice(4)]);
  });
