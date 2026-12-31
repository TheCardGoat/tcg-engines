import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { shangxiangFiercePrincess } from "./shangxiang-fierce-princess.ts";

/** @covers s2tzwv1uw3-a1 */
describe("Shangxiang, Fierce Princess — Imbue keyword", () => {
  proveImbueKeyword({
    card: shangxiangFiercePrincess,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

/** @covers s2tzwv1uw3-a2 */
for (const imbued of [true, false])
  it(`prevents non-Norm sources only on an imbued Shangxiang, imbued=${imbued}`, () => {
    const f = cardScenario(shangxiangFiercePrincess, {
      reserve: 5,
      zones: { hand: [shangxiangFiercePrincess, ...damageSpells(2)], "main-deck": copies(2) },
      opponent: { field: [woodlandSquirrels], "main-deck": copies(2) },
    });
    const { game, p, q, pay, object } = f,
      ally = p.card(shangxiangFiercePrincess);
    p.activate(shangxiangFiercePrincess, { reservePayment: pay(3), revealForImbue: imbued });
    passEffectsStack(game);
    dealSpellDamage(f, ally, 2);
    expect(game.markedDamage(ally.objectId)).toBe(imbued ? 0 : 2);
    advanceToMain(game, q.id);
    q.declareAttack(woodlandSquirrels, ally);
    game.resolveCombatWithoutRetaliation();
    expect(object(ally).zone).toBe("field");
    expect(game.markedDamage(ally.objectId)).toBe(1);
  });
