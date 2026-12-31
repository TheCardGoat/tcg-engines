import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { sixOfSpades } from "./six-of-spades.ts";
import { it, expect } from "vitest";

/** @covers tdRR5lQHMN-a2 */
for (const retarget of [false, true])
  it(`removes stealth, increases life only this turn and offers to take the attack, redirect=${retarget}`, () => {
    const { game, p, q, activate, object, stat, source, used } = cardistryScenario(
      sixOfSpades,
      "tdRR5lQHMN-a2",
      6,
    );
    const hero = p.zone("field")[0]!,
      attacker = q.card(fiveOfSpades);
    const stealth = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
        (k) => k.name === "stealth",
      );
    expect(stealth()).toBe(true);
    advanceToMain(game, q.id);
    q.declareAttack(attacker, hero);
    q.pass();
    activate();
    expect(stat(source, "life")).toBe(5);
    expect(stealth()).toBe(false);
    answerDecision(game, "resolve-optional-effect", retarget);
    passEffectsStack(game);
    expect(game.state.combat?.targetIds).toEqual([(retarget ? source : hero).objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(source.objectId)).toBe(retarget ? 1 : 0);
    expect(object(hero).damage).toBe(retarget ? 0 : 1);
    advanceToMain(game, p.id);
    expect(stat(source, "life")).toBe(3);
    expect(stealth()).toBe(true);
    used();
  });
