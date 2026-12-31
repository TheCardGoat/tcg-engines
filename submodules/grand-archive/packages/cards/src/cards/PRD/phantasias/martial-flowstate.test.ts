import { classBonusLeveledChampion } from "../../../testing/class-bonus-level.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { martialFlowstate } from "./martial-flowstate.ts";

/** @covers fekR8D4FpB-a2 */
describe("Martial Flowstate — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: martialFlowstate });
});

/** @covers fekR8D4FpB-a1 */
for (const matching of [true, false])
  it(`sacrifices itself on level-up, draws to memory and adds two to the next champion attack, class=${matching}`, () => {
    const { starter, lineage } = classBonusLeveledChampion(martialFlowstate, matching, 1);
    const [levelOne] = lineage;
    const { game, p, q, object } = cardScenario(martialFlowstate, {
      champion: starter,
      phase: "materialize",
      zones: {
        field: [martialFlowstate, trainingSword],
        memory: copies(1),
        "material-deck": [levelOne!],
        "main-deck": copies(4),
      },
    });
    const source = p.card(martialFlowstate),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      top = p.zone("main-deck")[0]!;
    p.materialize(levelOne!);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(object(hero).activeDefinitionId).toBe(levelOne!.canonicalId);
    expect(object(source).zone).toBe(matching ? "graveyard" : "field");
    expect(object(top).zone).toBe(matching ? "memory" : "main-deck");
    advanceToMain(game, p.id);
    p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 3 : 1);
  });
