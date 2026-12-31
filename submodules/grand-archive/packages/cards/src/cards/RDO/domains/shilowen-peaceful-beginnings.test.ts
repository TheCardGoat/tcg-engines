import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { stillwaterPatrol } from "../../DOA/allies/stillwater-patrol.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { shilowenPeacefulBeginnings } from "./shilowen-peaceful-beginnings.ts";
import { it, expect } from "vitest";

/** @covers L9zeix1x4N-a1 */
for (const accept of [true, false])
  it(`offers durability for the actual entering ally, including an opponent's ally, paid=${accept}`, () => {
    const { game, p, q, object } = cardScenario(shilowenPeacefulBeginnings, {
      firstPlayer: "playerTwo",
      zones: { field: [shilowenPeacefulBeginnings, giantTortoise], "main-deck": copies(2) },
      opponent: { hand: [stillwaterPatrol, ...copies(4)], "main-deck": copies(2) },
    });
    const domain = p.card(shilowenPeacefulBeginnings),
      ally = q.card(stillwaterPatrol),
      other = p.card(giantTortoise);
    q.activate(ally, {
      reservePayment: q
        .cards(woodlandSquirrels)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(currentDecision(game)?.playerId).toBe(p.id);
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(object(domain).counters.durability).toBe(accept ? 4 : 6);
    expect(object(ally).counters.bulwark ?? 0).toBe(accept ? 1 : 0);
    expect(object(other).counters.bulwark ?? 0).toBe(0);
    advanceToMain(game, p.id);
    p.declareAttack(other, ally);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(ally.objectId)).toBe(accept ? 0 : 1);
    expect(object(ally).counters.bulwark ?? 0).toBe(0);
  });
