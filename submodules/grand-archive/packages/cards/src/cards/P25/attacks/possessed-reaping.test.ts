import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { possessedReaping } from "./possessed-reaping.ts";
import { it, expect } from "vitest";

/** @covers oqDz2jIBZI-a1 */
for (const killed of [true, false])
  it(`takes only the killed ally as a rested Spirit and keeps its other types, killed=${killed}`, () => {
    const { game, p, q, attack, object } = attackScenario(possessedReaping, 3, {
      opponent: { field: [overchargedDroid, giantTortoise], graveyard: [blitzMage] },
    });
    const victim = q.card(killed ? overchargedDroid : giantTortoise),
      old = q.card(blitzMage);
    attack(victim);
    game.resolveCombatWithoutRetaliation();
    expect(object(old).zone).toBe("graveyard");
    expect(object(victim)).toMatchObject({
      controllerId: killed ? p.id : q.id,
      ownerId: q.id,
      zone: "field",
    });
    expect(object(victim).states.has("rested")).toBe(killed);
    const ch = deriveGrandArchiveCharacteristics(object(victim), {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    });
    expect(ch.types).toContain("ALLY");
    expect(ch.subtypes).toContain(killed ? "AUTOMATON" : "TURTLE");
    expect(ch.subtypes.includes("SPIRIT")).toBe(killed);
  });
