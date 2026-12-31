import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { malignantAthame } from "./malignant-athame.ts";
import { it, expect } from "vitest";

/** @covers 0dr40tfllk-a1 */
for (const [hand, memory, swap, matching, ally] of [
  [3, 5, true, true, false],
  [4, 2, true, true, false],
  [5, 0, true, true, false],
  [1, 4, false, true, false],
  [4, 3, false, true, false],
  [4, 5, true, false, false],
  [4, 5, true, true, true],
] as const)
  it(`checks the hit opponent's memory after the optional swap, ${hand}/${memory}, swap=${swap}, class=${matching}, ally=${ally}`, () => {
    const { game, p, q } = cardScenario(malignantAthame, {
      matching,
      zones: { field: [malignantAthame], memory: copies(5) },
      opponent: { hand: copies(hand), memory: copies(memory), field: [giantTortoise] },
    });
    const target = ally ? q.card(giantTortoise) : q.zone("field")[0]!,
      oldHand = q.zone("hand"),
      oldMemory = q.zone("memory"),
      own = p.zone("memory");
    p.declareAttack(p.zone("field")[0]!, target, { weaponIds: [p.card(malignantAthame).objectId] });
    const triggered = matching && !ally;
    if (triggered) {
      advanceCombatToTrigger(game, "0dr40tfllk-a1");
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", swap);
      passEffectsStack(game);
    }
    game.resolveCombatWithoutRetaliation();
    expect(q.zone("hand")).toEqual(triggered && swap ? oldMemory : oldHand);
    expect(q.zone("memory")).toEqual(triggered && swap ? oldHand : oldMemory);
    expect(p.zone("memory")).toEqual(own);
    expect(game.markedDamage(target.objectId)).toBe(
      1 + (triggered && (swap ? hand : memory) >= 4 ? 2 : 0),
    );
  });
