import { expect, it } from "vitest";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import {
  activateBeforeGlimpse,
  arrangeGlimpse,
  glimpseDeck,
} from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { fractalOfInsight } from "./fractal-of-insight.ts";

/** @covers rp5k1vt1cn-a1 */
for (const rest of [true, false])
  it(`may rest itself to glimpse two on entry, rest=${rest}`, () => {
    const { game, p, object, pay } = cardScenario(fractalOfInsight, {
      reserve: 2,
      zones: { hand: [fractalOfInsight], "main-deck": copies(5) },
    });
    const original = p.zone("main-deck");
    p.activate(fractalOfInsight, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(p.card(fractalOfInsight)).states.has("rested")).toBe(false);
    answerDecision(game, "resolve-optional-effect", rest);
    passEffectsStack(game);
    const deck = rest ? reorderGlimpse(game, p.id, 2) : original;
    expect(object(p.card(fractalOfInsight)).states.has("rested")).toBe(rest);
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toEqual(deck);
  });

for (const actor of ["player-one", "player-two"] as const)
  for (const accept of [true, false])
    for (const size of [1, 6]) {
      it(`${actor}: only a paid rest on entry grants Glimpse 2 (rest=${accept}, deck=${size})`, () => {
        const { game, source, deck } = activateBeforeGlimpse(fractalOfInsight, 2, {
          actor,
          deck: glimpseDeck(size),
        });
        expect(game.state.decision).toMatchObject({
          kind: "resolve-optional-effect",
          playerId: actor,
        });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
        const restored = restoreImbuedEntry(game);
        answerDecision(restored, "resolve-optional-effect", accept);
        passEffectsStack(restored);
        expect(restored.state.objects[source.objectId]!.states.has("rested")).toBe(accept);
        const expected = accept ? arrangeGlimpse(restored, actor, 2, 1) : deck;
        passEffectsStack(restored);
        expect(restored.player(actor).zone("main-deck")).toEqual(expected);
        expect(restored.state.decision).toBeFalsy();
        expect(restored.state.stack).toHaveLength(0);
      });
    }
