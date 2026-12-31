import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blazingDestrier } from "../../RDO/allies/blazing-destrier.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { lorraineBlademaster } from "./lorraine-blademaster.ts";

/** @covers TJTeWcZnsQ-a1 */
describe("Lorraine, Blademaster — Lineage restriction", () => {
  proveChampionLineage({
    card: lorraineBlademaster,
    lineageName: "Lorraine",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers TJTeWcZnsQ-a2 */
for (const expired of [false, true])
  it(`grants repeated attack bonuses and draws only on a kill, expired=${expired}`, () => {
    const wake = entryConditionResponse("wake", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { p, q, game, object } = cardScenario(lorraineBlademaster, {
      phase: "materialize",
      name: "Lorraine",
      lineage: [lineageTestChampion("Lorraine", 1)],
      zones: {
        "material-deck": [lorraineBlademaster],
        hand: [wake],
        field: [trainingSword],
        memory: copies(2),
        "main-deck": copies(6),
      },
      opponent: { field: [blazingDestrier], "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      ally = q.card(blazingDestrier);
    p.materialize(lorraineBlademaster);
    passEffectsStack(game);
    advanceToMain(game, p.id, expired ? game.state.turn.number : -1);
    const attack = (target: typeof hero) => {
      p.declareAttack(hero, target, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
    };
    const top = p.zone("main-deck")[0]!;
    attack(foe);
    expect(object(foe).damage).toBe(expired ? 1 : 3);
    expect(object(top).zone).toBe("main-deck");
    p.activate(wake);
    passEffectsStack(game);
    attack(ally);
    expect(object(ally).zone).toBe(expired ? "field" : "graveyard");
    expect(object(top).zone).toBe(expired ? "main-deck" : "hand");
  });
