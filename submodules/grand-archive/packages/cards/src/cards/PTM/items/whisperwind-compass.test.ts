import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { imperialRifleman } from "../../P24/allies/imperial-rifleman.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { whisperwindCompass } from "./whisperwind-compass.ts";

/** @covers UXqhPZEq0X-a1 */
describe("Whisperwind Compass — entry draw", () => {
  proveOnEnterDraw({
    card: whisperwindCompass,
    abilityId: "UXqhPZEq0X-a1",
    cost: { kind: "reserve", amount: 3 },
    destination: "memory",
  });
});

/** @covers UXqhPZEq0X-a2 */
for (const matching of [true, false])
  for (const buffed of [true, false])
    it(`only buffs a friendly Ranger without a buff counter as it becomes distant, matching=${matching}, buffed=${buffed}`, () => {
      const own = {
        kind: "each" as const,
        collection: {
          zones: ["field"] as const,
          player: "controller" as const,
          filter: { kind: "type" as const, oneOf: ["ALLY"] as const },
        },
      };
      const buff = entryConditionResponse("buff", {
        kind: "add-counter",
        subject: own,
        counter: "buff",
        amount: 1,
      });
      const far = entryConditionResponse("far", {
        kind: "set-object-state",
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ALLY"] } },
        },
        state: "distant",
        value: true,
      });
      const { game, p, q, object } = cardScenario(whisperwindCompass, {
        matching,
        zones: { hand: [buff, far], field: [whisperwindCompass, imperialRifleman, giantTortoise] },
        opponent: { field: [imperialRifleman] },
      });
      const ranger = p.card(imperialRifleman),
        animal = p.card(giantTortoise),
        foe = q.card(imperialRifleman);
      if (buffed) {
        p.activate(buff);
        passEffectsStack(game);
      }
      p.activate(far);
      passEffectsStack(game);
      for (const c of [ranger, animal, foe]) expect(object(c).states.has("distant")).toBe(true);
      expect([ranger, animal, foe].map((c) => object(c).counters.buff ?? 0)).toEqual([
        Number(buffed || matching),
        Number(buffed),
        0,
      ]);
    });
