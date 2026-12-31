import { transformFabled } from "../../../testing/fatestone-transform.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { fabledSapphireFatestone } from "../items/fabled-sapphire-fatestone.ts";
import { byakkosCommand } from "./byakkos-command.ts";
import { it, expect } from "vitest";

/** @covers l4rdualc8p-a1 */
for (const shenju of [true, false])
  for (const rested of [true, false])
    it(`buffs the Beast but wakes only a Shenju, Shenju=${shenju}, rested=${rested}`, () => {
      const fixture = cardScenario(byakkosCommand, {
        name: "Guo Jia",
        level: 2,
        reserve: 12,
        zones: {
          field: [fabledSapphireFatestone, grayWolf, giantTortoise],
          hand: [byakkosCommand, ...copies(9, whirlwindThreads)],
          "main-deck": copies(6),
        },
        opponent: { "main-deck": copies(5) },
      });
      const { game, p, q, object, stat, pay, activateFor } = fixture;
      const target = shenju
          ? transformFabled(fixture, fabledSapphireFatestone, 9)
          : p.card(grayWolf),
        foe = q.zone("field")[0]!;
      if (rested) {
        p.declareAttack(target, foe);
        game.resolveCombatWithoutRetaliation();
      }
      expect(object(target).states.has("rested")).toBe(rested);
      expect(() =>
        p.activate(byakkosCommand, {
          targets: { "target-1": [p.card(giantTortoise).objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
      activateFor(byakkosCommand, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(object(target).states.has("rested")).toBe(rested && !shenju);
      expect(object(target).counters.buff).toBe(1);
      expect(stat(target, "power")).toBe(shenju ? 4 : 3);
      advanceToMain(game, q.id);
      expect(stat(target, "life")).toBe(shenju ? 10 : 3);
    });
