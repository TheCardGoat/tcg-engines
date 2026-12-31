import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { enfeebledDagger } from "../../DTR/items/enfeebled-dagger.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { curvedDagger } from "../../DOA/weapons/curved-dagger.ts";
import { describe, it, expect } from "vitest";
import { sharpenBlade } from "./sharpen-blade.ts";
import { proveTargetedClassCounter } from "../../../testing/targeted-class-counter.ts";

/** @covers bscxwjbqjd-a2 */
describe("Sharpen Blade — Class Bonus preparation", () =>
  proveTargetedClassCounter(sharpenBlade, "preparation", "dagger"));

/** @covers bscxwjbqjd-a1 */
for (const own of [true, false])
  for (const matching of [true, false])
    it(`sharpens either player's Dagger only for the turn and awards preparation separately, own=${own}, class=${matching}`, () => {
      const { game, p, q, object, stat, pay, activateFor } = cardScenario(sharpenBlade, {
        matching,
        reserve: 3,
        zones: {
          hand: [sharpenBlade],
          field: [curvedDagger, trainingSword, enfeebledDagger],
          "main-deck": copies(6),
        },
        opponent: { field: [curvedDagger], "main-deck": copies(5) },
      });
      const target = (own ? p : q).card(curvedDagger),
        other = (own ? q : p).card(curvedDagger),
        hero = p.zone("field")[0]!;
      for (const wrong of [p.card(trainingSword), p.card(enfeebledDagger), hero])
        expect(() =>
          p.activate(sharpenBlade, {
            targets: { "target-1": [wrong.objectId] },
            reservePayment: pay(2),
          }),
        ).toThrow();
      activateFor(sharpenBlade, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(stat(target, "power")).toBe(3);
      expect(stat(other, "power")).toBe(1);
      expect(object(hero).counters.preparation ?? 0).toBe(matching ? 1 : 0);
      advanceToMain(game, q.id);
      expect(stat(target, "power")).toBe(1);
    });
