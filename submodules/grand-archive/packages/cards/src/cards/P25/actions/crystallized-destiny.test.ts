import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { companionFatestone } from "../items/companion-fatestone.ts";
import { crystallizedDestiny } from "./crystallized-destiny.ts";
import { it, expect } from "vitest";

/** @covers l36wwe3d5c-a1 */
/** @covers l36wwe3d5c-a2 */
for (const stones of [0, 1, 2])
  for (const amount of [6, 7, 8])
    it(`counts friendly Fatestones and taxes opponents at seven prevented, stones=${stones}, damage=${amount}`, () => {
      const { game, p, q, object, pay, activateFor } = cardScenario(crystallizedDestiny, {
        level: amount - 1,
        matching: false,
        reserve: 11,
        zones: {
          field: copies(stones, companionFatestone),
          hand: [crystallizedDestiny, fireball, nascentBlast],
        },
        opponent: { field: [companionFatestone], hand: [nascentBlast, ...copies(6)] },
      });
      const hero = p.zone("field")[0]!,
        targets = { "target-1": [hero.objectId] };
      activateFor(crystallizedDestiny, stones >= 2 ? 1 : 3);
      passEffectsStack(game);
      p.activate(fireball, { targets, reservePayment: pay(4) });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(0);
      p.activate(nascentBlast, { targets, reservePayment: pay(3) });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(3);
      p.pass();
      const reply = (n: number) =>
        q.activate(nascentBlast, {
          targets,
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
      expect(() => reply(amount >= 7 ? 3 : 5)).toThrow();
      reply(amount >= 7 ? 5 : 3);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(6);
    });
