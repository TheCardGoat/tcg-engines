import { transformFabled } from "../../../testing/fatestone-transform.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { palaceGuard } from "../../AMB/allies/palace-guard.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { fabledSapphireFatestone } from "../items/fabled-sapphire-fatestone.ts";
import { suzakusCommand } from "./suzakus-command.ts";
import { it, expect } from "vitest";

/** @covers 5v598k3m1w-a1 */
for (const shenju of [true, false])
  for (const prevent of [true, false])
    it(`grants Unblockable before targeting and unpreventable extra power only to a Shenju, Shenju=${shenju}, prevention=${prevent}`, () => {
      const fixture = cardScenario(suzakusCommand, {
        name: "Guo Jia",
        level: 2,
        reserve: 11,
        zones: {
          field: [fabledSapphireFatestone, grayWolf, giantTortoise],
          hand: [suzakusCommand, ...copies(9, whirlwindThreads)],
        },
        opponent: { field: [palaceGuard], hand: [waterBarrier, ...copies(3)] },
      });
      const { p, q, game, pay, object, stat } = fixture;
      const beast = shenju
          ? transformFabled(fixture, fabledSapphireFatestone, 9)
          : p.card(grayWolf),
        foe = q.zone("field")[0]!;
      expect(() => p.declareAttack(beast, foe)).toThrow();
      const cast = (ref: typeof beast) =>
        p.activate(suzakusCommand, {
          reservePayment: pay(2),
          targets: { "target-beast": [ref.objectId] },
        });
      expect(() => cast(p.card(giantTortoise))).toThrow();
      cast(beast);
      passEffectsStack(game);
      expect(stat(beast, "power")).toBe(shenju ? 3 : 2);
      expect(() => p.declareAttack(p.card(giantTortoise), foe)).toThrow();
      p.declareAttack(beast, foe);
      passEffectsStack(game);
      if (prevent) {
        p.pass();
        q.activate(waterBarrier, {
          reservePayment: q
            .cards(woodlandSquirrels)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
      }
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(shenju ? 7 : prevent ? 1 : 4);
      expect(stat(beast, "power")).toBe(shenju ? 3 : 2);
    });
