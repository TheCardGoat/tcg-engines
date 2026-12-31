import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { stillwaterPatrol } from "../../DOA/allies/stillwater-patrol.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { prototypeShield } from "./prototype-shield.ts";

/** @covers zadf9q1vk8-a1 */
describe("Prototype Shield — Link", () => {
  proveIntrinsicLink({
    card: prototypeShield,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers zadf9q1vk8-a2 */
for (const matching of [true, false])
  it(`protects only the linked attacker including retaliation, matching=${matching}`, () => {
    const f = cardScenario(prototypeShield, {
      matching,
      phase: "materialize",
      zones: {
        field: [giantTortoise],
        "material-deck": [prototypeShield],
        "main-deck": copies(2),
        hand: damageSpells(1),
        memory: copies(1),
      },
      opponent: { field: [stillwaterPatrol] },
    });
    const { game, p, q, object } = f,
      ally = p.card(giantTortoise),
      defender = q.card(stillwaterPatrol);
    p.materialize(prototypeShield, { targets: { "intrinsic-link-target": [ally.objectId] } });
    passEffectsStack(game);
    advanceToMain(game, p.id);
    expect(object(p.card(prototypeShield)).hostId).toBe(ally.objectId);
    dealSpellDamage(f, ally, 1);
    expect(game.markedDamage(ally.objectId)).toBe(1);
    p.declareAttack(ally, defender);
    for (let step = 0; game.state.combat && step < 64; step++) {
      if (currentDecision(game)?.kind === "choose-retaliators")
        answerDecision(game, "choose-retaliators", [defender.objectId]);
      else {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error("Missing retaliation window");
        game.player(wait.playerId).pass();
      }
    }
    expect(game.state.combat).toBeNull();
    expect(game.markedDamage(defender.objectId)).toBe(1);
    expect(game.markedDamage(ally.objectId)).toBe(matching ? 1 : 3);
  });
