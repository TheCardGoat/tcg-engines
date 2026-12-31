import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { quietusBlade } from "./quietus-blade.ts";
import { it, expect } from "vitest";

/** @covers 4c7XZeezka-a1 */
for (const matching of [true, false])
  for (const empty of [true, false])
    it(`grants power and a paid rest ability with an empty material deck, class=${matching}, empty=${empty}`, () => {
      const { game, p, q, object, stat, pay } = cardScenario(quietusBlade, {
        matching,
        reserve: 4,
        zones: { field: [quietusBlade], "material-deck": empty ? [] : [trainingSword] },
        opponent: { "main-deck": copies(3) },
      });
      const blade = p.card(quietusBlade),
        foe = q.zone("field")[0]!,
        active = matching && empty;
      const keywords = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(blade)).map(
          (k) => k.name,
        );
      const activate = (n: number) =>
        p.activateAbility(blade, "granted-41yo5p-a1", { reservePayment: pay(n) });
      expect(stat(blade, "power")).toBe(active ? 6 : 2);
      expect(keywords()).not.toContain("spellshroud");
      const before = game.state;
      for (const amount of active ? [2, 4] : [3]) expect(() => activate(amount)).toThrow();
      expect(game.state).toEqual(before);
      if (active) {
        activate(3);
        passEffectsStack(game);
        expect(object(blade).states.has("rested")).toBe(true);
        expect(keywords()).toContain("spellshroud");
      }
      p.declareAttack(p.zone("field")[0]!, foe, { weaponIds: [blade.objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(active ? 6 : 2);
      advanceToMain(game, q.id);
      expect(keywords()).not.toContain("spellshroud");
    });
