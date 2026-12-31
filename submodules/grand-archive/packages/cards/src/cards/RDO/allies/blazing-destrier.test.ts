import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blazingDestrier } from "./blazing-destrier.ts";
import { it, expect } from "vitest";

/** @covers ptY1FUlbbs-a2 */
for (const branch of ["attack", "another", "lethal", "weapon"])
  it(`deals damage to the attacking unit and its own champion only when attacked, ${branch}`, () => {
    const { game, p, q, object } = cardScenario(blazingDestrier, {
      zones: { field: [giantTortoise, woodlandSquirrels, trainingSword] },
      opponent: { field: [blazingDestrier, giantTortoise] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      mount = q.card(blazingDestrier),
      attacker =
        branch === "weapon"
          ? hero
          : p.card(branch === "lethal" ? woodlandSquirrels : giantTortoise);
    p.declareAttack(
      attacker,
      branch === "another" ? q.card(giantTortoise) : mount,
      branch === "weapon" ? { weaponIds: [p.card(trainingSword).objectId] } : {},
    );
    expect(object(foe).damage).toBe(0);
    if (branch !== "another") expect(game.state.stack.at(-1)?.sourceId).toBe(mount.objectId);
    passEffectsStack(game);
    expect(object(foe).damage).toBe(branch === "another" ? 0 : 2);
    if (branch === "lethal") expect(object(attacker).zone).toBe("graveyard");
    else expect(game.markedDamage(attacker.objectId)).toBe(branch === "another" ? 0 : 2);
    if (game.state.combat) game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(mount.objectId)).toBe(["weapon", "attack"].includes(branch) ? 1 : 0);
  });
