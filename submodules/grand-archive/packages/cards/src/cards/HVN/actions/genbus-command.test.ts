import { damageScenario } from "../../../testing/damage-scenario.ts";
import { transformFabled } from "../../../testing/fatestone-transform.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { fabledSapphireFatestone } from "../items/fabled-sapphire-fatestone.ts";
import { genbusCommand } from "./genbus-command.ts";
import { it, expect } from "vitest";

/** @covers jjwp945rlb-a1 */
for (const shenju of [true, false])
  for (const amount of [0, 4, 8])
    it(`gives a Beast life this turn and recovers only for a Shenju, Shenju=${shenju}, damage=${amount}`, () => {
      const fixture = damageScenario(genbusCommand, amount, {
        name: "Guo Jia",
        reserve: 12,
        zones: {
          field: [fabledSapphireFatestone, giantTortoise],
          hand: [genbusCommand, ...copies(9, whirlwindThreads)],
          "main-deck": copies(6),
        },
        opponent: { field: [grayWolf], "main-deck": copies(5) },
      });
      const { p, q, game, stat, object, pay, activateFor } = fixture;
      const target = shenju
          ? transformFabled(fixture, fabledSapphireFatestone, 9)
          : q.card(grayWolf),
        hero = p.zone("field")[0]!,
        life = shenju ? 9 : 2;
      expect(() =>
        p.activate(genbusCommand, {
          targets: { "target-1": [p.card(giantTortoise).objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
      activateFor(genbusCommand, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(stat(target, "life")).toBe(life + 3);
      expect(object(hero).damage).toBe(shenju ? Math.max(amount - 6, 0) : amount);
      advanceToMain(game, q.id);
      expect(stat(target, "life")).toBe(life);
    });
