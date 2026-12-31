import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lostInThought } from "../../P24/actions/lost-in-thought.ts";
import { describe, it, expect } from "vitest";
import { harbingerOfLightning } from "./harbinger-of-lightning.ts";
import { proveShenjuElementPermission } from "../../../testing/shenju-element-permission.ts";

/** @covers 1i5z6r7s9k-a1 */
describe("harbingerOfLightning — arcane Shenju element permission", () => {
  proveShenjuElementPermission(harbingerOfLightning);
});

/** @covers 1i5z6r7s9k-a2 */
for (const branch of ["constant", "variable", "random", "empty", "missing source", "no class"])
  for (const self of [true, false])
    it(`banishes from the graveyard and memory before announcing the Spell, ${branch}, friendly target=${self}`, () => {
      const kill = removeAllies();
      const memory =
        branch === "empty"
          ? []
          : branch === "variable"
            ? [lostInThought]
            : branch === "random"
              ? [giantTortoise, blitzMage]
              : [giantTortoise];
      const { game, p, q, object } = cardScenario(harbingerOfLightning, {
        matching: branch !== "no class",
        zones: { field: [harbingerOfLightning, revokerBell], hand: [kill], memory },
        opponent: { field: [blitzMage] },
      });
      const ally = p.card(harbingerOfLightning),
        hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      p.activate(kill);
      p.pass();
      q.pass();
      expect(object(ally).zone).toBe("graveyard");
      expect(p.zone("memory")).toHaveLength(memory.length);
      expect(game.state.decision).toBeNull();
      if (branch === "missing source")
        p.activateAbility(revokerBell, "YGNgrHBAh2-a2", {
          targets: { "target-card": [ally.objectId] },
        });
      passEffectsStack(game);
      expect(object(ally).zone).toBe(branch === "no class" ? "graveyard" : "banishment");
      expect(p.zone("memory")).toHaveLength(
        branch === "no class" ? memory.length : Math.max(0, memory.length - 1),
      );
      const triggered = ["constant", "variable", "random"].includes(branch);
      if (triggered) {
        expect(p.zone("banishment")).toHaveLength(2);
        announceTrigger(
          game,
          [self ? hero : foe],
          [[q.card(blitzMage)], [hero, foe]],
          "target-champion",
        );
        expect(object(foe).damage).toBe(0);
        expect(object(hero).damage).toBe(0);
        passEffectsStack(game);
      }
      const amount = !triggered
        ? 0
        : branch === "variable"
          ? 2
          : p.cards(giantTortoise, { zone: "banishment" }).length
            ? 6
            : 5;
      expect(game.state.decision).toBeNull();
      expect(object(hero).damage).toBe(self ? amount : 0);
      expect(object(foe).damage).toBe(self ? 0 : amount);
    });
