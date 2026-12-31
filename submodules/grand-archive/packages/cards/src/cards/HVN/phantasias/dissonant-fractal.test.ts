import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../actions/whirlwind-threads.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { maidenOfShimmeringAir } from "./maiden-of-shimmering-air.ts";
import { describe, it, expect } from "vitest";
import { dissonantFractal } from "./dissonant-fractal.ts";
import { proveEntryGlimpse } from "../../../testing/entry-glimpse.ts";

/** @covers 2d7rgchttu-a1 */
describe("Dissonant Fractal entry Glimpse", () => proveEntryGlimpse(dissonantFractal, 1, 4));

/** @covers 2d7rgchttu-a2 */
for (const count of [0, 1, 2, 3])
  it(`requires two other friendly phantasias before it can pay one reserve, others=${count}`, () => {
    const { game, p, object } = cardScenario(dissonantFractal, {
      zones: {
        field: [dissonantFractal, blitzMage, ...copies(count, maidenOfShimmeringAir)],
        hand: [whirlwindThreads, whirlwindThreads],
      },
      opponent: { field: copies(2, maidenOfShimmeringAir) },
    });
    const source = p.card(dissonantFractal);
    const cast = () =>
      p.activate(p.cards(whirlwindThreads, { zone: "hand" })[0]!, {
        reservePayment: [{ kind: "reservable", objectId: source.objectId }],
      });
    expect(
      grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
        (k) => k.name === "reservable",
      ),
    ).toBe(count >= 2);
    if (count >= 2) {
      cast();
      passEffectsStack(game);
    }
    expect(object(source).states.has("rested")).toBe(count >= 2);
    const before = game.state;
    expect(cast).toThrow();
    expect(game.state).toEqual(before);
    expect(p.zone("memory")).toHaveLength(0);
  });
