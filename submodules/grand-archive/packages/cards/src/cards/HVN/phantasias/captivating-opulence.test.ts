import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blightsRing } from "../../RDO/items/blights-ring.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { captivatingOpulence } from "./captivating-opulence.ts";

/** @covers tnl3qr42vp-a1 */
describe("Captivating Opulence — entry draw", () => {
  proveOnEnterDraw({
    card: captivatingOpulence,
    abilityId: "tnl3qr42vp-a1",
    cost: { kind: "reserve", amount: 3 },
    destination: "memory",
  });
});

/** @covers tnl3qr42vp-a2 */
for (const bonus of [true, false])
  for (const opposing of [true, false])
    it(`taxes only opposing Regalia abilities for Diao Chan, bonus=${bonus}, opposing=${opposing}`, () => {
      const { game, p, q, object } = cardScenario(captivatingOpulence, {
        name: bonus ? "Diao Chan" : "Other",
        reserve: 7,
        zones: { field: [captivatingOpulence, blightsRing], "main-deck": copies(2) },
        opponent: { field: [blightsRing], hand: copies(7), "main-deck": copies(2) },
      });
      const actor = opposing ? q : p,
        source = actor.card(blightsRing),
        expected = bonus && opposing ? 6 : 4,
        draw = actor.zone("main-deck")[0]!;
      if (opposing) p.pass();
      const use = (n: number) =>
        actor.activateAbility(source, "u8LjHnH6iC-a1", {
          targets: { "target-champion": [actor.zone("field")[0]!.objectId] },
          reservePayment: actor
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
      for (const n of [expected - 1, expected + 1]) {
        const before = game.state;
        expect(() => use(n)).toThrow();
        expect(game.state).toEqual(before);
      }
      use(expected);
      expect(actor.zone("memory")).toHaveLength(expected);
      passEffectsStack(game);
      expect(object(draw).zone).toBe("memory");
      expect(object(source).zone).toBe("inner-lineage");
    });
