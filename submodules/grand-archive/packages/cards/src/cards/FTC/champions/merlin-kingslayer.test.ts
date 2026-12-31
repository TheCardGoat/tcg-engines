import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { steelHalberd } from "../../P24/weapons/steel-halberd.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { merlinKingslayer } from "./merlin-kingslayer.ts";

/** @covers rz1bqry41l-a1 */
describe("Merlin, Kingslayer — Lineage restriction", () => {
  proveChampionLineage({
    card: merlinKingslayer,
    lineageName: "Merlin",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers rz1bqry41l-a2 */
it("counts the new level counter before testing parity, with a draw and attack bonus on even turns", () => {
  const { game, p, q, object } = cardScenario(merlinKingslayer, {
    phase: "materialize",
    name: "Merlin",
    lineage: [lineageTestChampion("Merlin", 1), lineageTestChampion("Merlin", 2), merlinKingslayer],
    zones: { field: [trainingSword, steelHalberd], "main-deck": copies(15) },
    opponent: { "main-deck": copies(12) },
  });
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  let damage = 0;
  for (const n of [1, 2, 3, 4]) {
    advanceToPhase(game, p.id, "recollection", n === 1 ? -1 : game.state.turn.number);
    const before = p.zone("hand").length;
    passEffectsStack(game);
    expect(object(hero).counters.level).toBe(n);
    expect(p.zone("hand")).toHaveLength(before + (n % 2 === 0 ? 1 : 0));
    advanceToMain(game, p.id);
    const weapon = p.card(n <= 2 ? trainingSword : steelHalberd);
    p.declareAttack(hero, foe, { weaponIds: [weapon.objectId] });
    game.resolveCombatWithoutRetaliation();
    damage += (n % 2 === 0 ? 2 : 0) + (n <= 2 ? 1 : 2);
    expect(object(foe).damage).toBe(damage);
  }
});
