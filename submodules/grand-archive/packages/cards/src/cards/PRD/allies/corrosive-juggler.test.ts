import { announceTrigger } from "../../../testing/announce-trigger.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { corrosiveJuggler } from "./corrosive-juggler.ts";

/** @covers Ow9tNHwpUB-a1 */
describe("Corrosive Juggler Fast Activation", () => {
  proveClassBonusFastActivation(corrosiveJuggler, "none");
});

/** @covers Ow9tNHwpUB-a2 */
for (const accept of [true, false])
  it(`asks for a target after the rest, damages it and reduces only its attacks, accepted=${accept}`, () => {
    const { game, p, q, object, stat, activateFor } = cardScenario(corrosiveJuggler, {
      level: 3,
      reserve: 3,
      zones: {
        hand: [corrosiveJuggler],
        field: [lavasoulTiger, trainingSword],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const source = p.card(corrosiveJuggler),
      ally = p.card(lavasoulTiger),
      foe = q.zone("field")[0]!;
    activateFor(corrosiveJuggler, 2);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    if (accept) {
      expect(object(source).states.has("rested")).toBe(true);
      announceTrigger(game, [ally], [[p.card(trainingSword)], [], [ally, foe]]);
      expect(game.markedDamage(ally.objectId)).toBe(0);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(object(source).states.has("rested")).toBe(accept);
    expect(game.markedDamage(ally.objectId)).toBe(Number(accept));
    expect(stat(ally, "power")).toBe(5);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(accept ? 3 : 5);
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(accept ? 8 : 10);
  });
