import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveClassFoster } from "../../../testing/class-foster.ts";
import { tidebreakerSentinel } from "./tidebreaker-sentinel.ts";

/** @covers 3kwkn38b7v-a1 */
describe("tidebreaker-sentinel — Class Bonus Foster", () => proveClassFoster(tidebreakerSentinel));

/** @covers 3kwkn38b7v-a2 */
/** @covers 3kwkn38b7v-a3 */
for (const matching of [true, false])
  it(`mills once and gains life and Taunt on Foster, matching=${matching}`, () => {
    const { game, p, object, stat } = cardScenario(tidebreakerSentinel, {
      firstPlayer: "playerTwo",
      matching,
      zones: { field: [tidebreakerSentinel], "main-deck": copies(10) },
      opponent: { "main-deck": copies(5) },
    });
    const ally = p.card(tidebreakerSentinel),
      top = p.zone("main-deck").slice(0, 3);
    const taunt = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).some(
        (k) => k.name === "taunt",
      );
    expect(taunt()).toBe(false);
    expect(stat(ally, "life")).toBe(3);
    for (let turn = 0; turn < 2; turn++) {
      advanceToPhase(game, p.id, "recollection", game.state.turn.number);
      passEffectsStack(game);
      expect(object(ally).states.has("fostered")).toBe(matching);
      expect(taunt()).toBe(matching);
      expect(stat(ally, "life")).toBe(matching ? 5 : 3);
      expect(p.zone("graveyard")).toHaveLength(matching ? 3 : 0);
      if (matching) expect(p.zone("graveyard")).toEqual(expect.arrayContaining(top));
    }
  });
