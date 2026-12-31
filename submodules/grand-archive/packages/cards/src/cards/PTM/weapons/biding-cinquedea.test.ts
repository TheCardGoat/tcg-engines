import { advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { bidingCinquedea } from "./biding-cinquedea.ts";
import { it, expect } from "vitest";

/** @covers uqICHZa3Wz-a1 */
for (const matching of [true, false])
  it(`charges once, adds preparation and grants power only for its second turn, class=${matching}`, () => {
    const { game, p, object, stat } = cardScenario(bidingCinquedea, {
      matching,
      zones: { field: [bidingCinquedea], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const hero = p.zone("field")[0]!,
      source = p.card(bidingCinquedea);
    for (const turn of [1, 2, 3]) {
      advanceToMain(game, p.id, game.state.turn.number);
      expect(object(source).counters["named:charge"] ?? 0).toBe(matching ? Math.min(turn, 2) : 0);
      expect(object(hero).counters.preparation ?? 0).toBe(Number(matching && turn >= 2));
      expect(stat(source, "power")).toBe(matching && turn === 2 ? 2 : 1);
    }
  });
