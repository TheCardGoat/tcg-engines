import { corhaziLightblade } from "../../DOA/allies/corhazi-lightblade.ts";
import { deliveryDroid } from "../../PRD/allies/delivery-droid.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { mordredAurelianRegent } from "./mordred-aurelian-regent.ts";

/** @covers XPl2UAO9se-a1 */
describe("Mordred, Aurelian Regent — Lineage restriction", () => {
  proveChampionLineage({
    card: mordredAurelianRegent,
    lineageName: "Mordred",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers XPl2UAO9se-a2 */
for (const expired of [true, false])
  it(`applies the power and recovery to the same attack only, expired=${expired}`, () => {
    const hit = entryConditionResponse("hit", {
      kind: "deal-damage",
      recipient: { kind: "champion", player: "controller" },
      source: { kind: "source" },
      amount: 7,
    });
    const wake = entryConditionResponse("wake", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { p, q, game, object } = cardScenario(mordredAurelianRegent, {
      phase: "materialize",
      name: "Mordred",
      lineage: [lineageTestChampion("Mordred", 1), lineageTestChampion("Mordred", 2)],
      zones: {
        "material-deck": [mordredAurelianRegent],
        hand: [hit, wake],
        field: [trainingSword],
        memory: copies(3),
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.materialize(mordredAurelianRegent);
    passEffectsStack(game);
    advanceToMain(game, p.id, expired ? game.state.turn.number : -1);
    p.activate(hit);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(7);
    for (let n = 1; n <= 2; n++) {
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      expect(game.state.stack).toHaveLength(0);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(n + (expired ? 0 : 3));
      expect(object(hero).damage).toBe(expired ? 7 : 4);
      if (n === 1) {
        p.activate(wake);
        passEffectsStack(game);
      }
    }
  });

/** @covers XPl2UAO9se-a3 */
it("delevels only on its controller's Luxem activation, before that card resolves", () => {
  const lower = lineageTestChampion("Mordred", 2);
  const { p, game, object, pay } = cardScenario(mordredAurelianRegent, {
    name: "Mordred",
    lineage: [lineageTestChampion("Mordred", 1), lower, mordredAurelianRegent],
    reserve: 3,
    zones: { hand: [deliveryDroid, corhaziLightblade] },
  });
  const hero = p.zone("field")[0]!,
    light = p.card(corhaziLightblade);
  p.activate(deliveryDroid, { reservePayment: pay(1) });
  passEffectsStack(game);
  expect(object(hero).activeDefinitionId).toBe(mordredAurelianRegent.canonicalId);
  p.activate(light, { reservePayment: pay(2) });
  expect(game.state.stack.at(-1)).toMatchObject({
    kind: "triggered-ability",
    ability: { id: "XPl2UAO9se-a3" },
  });
  p.pass();
  game.player("player-two").pass();
  expect(object(light).zone).toBe("effects-stack");
  expect(object(hero).activeDefinitionId).toBe(lower.canonicalId);
  expect(p.cards(mordredAurelianRegent, { zone: "material-deck" })).toHaveLength(1);
  passEffectsStack(game);
  expect(object(light).zone).toBe("field");
});
