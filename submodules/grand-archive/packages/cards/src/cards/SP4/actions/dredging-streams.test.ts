import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { dredgingStreams } from "./dredging-streams.ts";
import { proveLevelFloatingMemory } from "../../../testing/level-floating-memory.ts";

/** @covers wmt0x5zado-a2 */
describe("dredgingStreams — level Floating Memory", () => {
  proveLevelFloatingMemory(dredgingStreams, 2);
});

/** @covers wmt0x5zado-a1 */
for (const own of [true, false])
  for (const removed of [true, false])
    it(`banishes a card from either graveyard and checks it again at resolution, own=${own}, removed=${removed}`, () => {
      const { game, p, q, object, pay } = cardScenario(dredgingStreams, {
        reserve: 2,
        zones: { field: [revokerBell], hand: [dredgingStreams], graveyard: [giantTortoise] },
        opponent: { graveyard: [giantTortoise] },
      });
      const target = (own ? p : q).card(giantTortoise),
        other = (own ? q : p).card(giantTortoise),
        bell = p.card(revokerBell);
      const cast = (cards: (typeof target)[]) =>
        p.activate(dredgingStreams, {
          targets: { "target-card": cards.map((r) => r.objectId) },
          reservePayment: pay(2),
        });
      for (const invalid of [[], [target, other], [bell]]) expect(() => cast(invalid)).toThrow();
      cast([target]);
      if (removed)
        p.activateAbility(bell, "YGNgrHBAh2-a2", { targets: { "target-card": [target.objectId] } });
      passEffectsStack(game);
      expect(object(target).zone).toBe("banishment");
      expect(
        game.state.eventHistory.filter(
          (e) =>
            e.type === "object-moved" && e.objectId === target.objectId && e.from === "graveyard",
        ),
      ).toHaveLength(1);
      expect(object(target).banishedBy?.sourceId).toBe(
        (removed ? bell : p.card(dredgingStreams)).objectId,
      );
      expect(object(other).zone).toBe("graveyard");
    });
