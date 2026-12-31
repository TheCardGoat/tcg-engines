import { omenScenario } from "../../../testing/omen-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { sinistreStab } from "../../P25/attacks/sinistre-stab.ts";
import { embraceNoir } from "./embrace-noir.ts";
import { it, expect } from "vitest";

/** @covers pw9b6IJWEr-a1 */
/** @covers pw9b6IJWEr-a2 */
for (const bonus of [true, false])
  for (const umbra of [true, false])
    it(`gives all allies temporary stealth, draws with an Umbra omen and Ciel, bonus=${bonus}, umbra=${umbra}`, () => {
      const { game, p, q, object, hero, foe, pay } = omenScenario(
        embraceNoir,
        [umbra ? sinistreStab : blitzMage],
        {
          name: bonus ? "Ciel" : "Other",
          reserve: 2,
          zones: { hand: [embraceNoir], field: [giantTortoise], "main-deck": copies(2) },
          opponent: { field: [giantTortoise], banishment: [sinistreStab], "main-deck": copies(2) },
        },
      );
      const top = p.zone("main-deck")[0]!,
        allies = [p.card(giantTortoise), q.card(giantTortoise)];
      p.activate(embraceNoir, { reservePayment: pay(2) });
      passEffectsStack(game);
      const stealth = (unit: typeof hero) =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(unit)).some(
          (k) => k.name === "stealth",
        );
      expect(allies.map(stealth)).toEqual([true, true]);
      expect([hero, foe].map(stealth)).toEqual([false, false]);
      expect(object(top).zone).toBe(bonus && umbra ? "memory" : "main-deck");
      advanceToMain(game, q.id);
      expect(allies.map(stealth)).toEqual([false, false]);
    });
