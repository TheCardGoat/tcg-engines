import { passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { greenSlime } from "./green-slime.ts";
import { bedivereWoodlandOverseer } from "./bedivere-woodland-overseer.ts";
import { it, expect } from "vitest";

/** @covers pwakb1k0zi-a1 */
for (const friend of [greenSlime, giantTortoise, blitzMage])
  it(`requires another Animal or Beast for taunt, friend=${friend.slug}`, () => {
    const { p, q, game, object } = cardScenario(bedivereWoodlandOverseer, {
      firstPlayer: "playerTwo",
      zones: { field: [bedivereWoodlandOverseer, friend] },
      opponent: { field: [galesMare] },
    });
    const source = p.card(bedivereWoodlandOverseer),
      active = friend !== blitzMage;
    expect(
      grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
        (k) => k.name === "taunt",
      ),
    ).toBe(active);
    const hit = () => q.declareAttack(galesMare, p.zone("field")[0]!);
    if (active) {
      expect(hit).toThrow();
      q.declareAttack(galesMare, source);
    } else hit();
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(source.objectId)).toBe(active ? 2 : 0);
  });

/** @covers pwakb1k0zi-a2 */
for (const matching of [false, true])
  for (const level of [2, 3, 4])
    it(`on death buffs friendly Animals and Beasts at level three with class bonus, class=${matching}, level=${level}`, () => {
      const { p, q, game, pay, object } = cardScenario(bedivereWoodlandOverseer, {
        level,
        matching,
        reserve: 4,
        zones: {
          field: [bedivereWoodlandOverseer, giantTortoise, greenSlime, blitzMage],
          hand: [fireball],
        },
        opponent: { field: [giantTortoise] },
      });
      const source = p.card(bedivereWoodlandOverseer);
      p.activate(fireball, { targets: { "target-1": [source.objectId] }, reservePayment: pay(4) });
      passEffectsStack(game);
      expect(object(source).zone).toBe(level >= 3 ? "graveyard" : "field");
      for (const target of [p.card(giantTortoise), p.card(greenSlime)])
        expect(object(target).counters.buff ?? 0).toBe(level >= 3 && matching ? 1 : 0);
      for (const target of [p.card(blitzMage), q.card(giantTortoise)])
        expect(object(target).counters.buff ?? 0).toBe(0);
    });
