import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { it, expect } from "vitest";
import { mechanicalHare } from "./mechanical-hare.ts";
import { proveGraveyardBanishTrigger } from "../../../testing/single-graveyard.ts";

/** @covers j3q2svdv3z-a2 */
proveGraveyardBanishTrigger(mechanicalHare, "on-attack");

/** @covers j3q2svdv3z-a1 */
for (const matching of [false, true])
  it(`gets one entry buff only for the matching class, matching=${matching}`, () => {
    const { p, q, game, object, pay } = cardScenario(mechanicalHare, {
      matching,
      reserve: 2,
      zones: { hand: [mechanicalHare], graveyard: [giantTortoise], "main-deck": [giantTortoise] },
      opponent: { "main-deck": [giantTortoise] },
    });
    const source = p.card(mechanicalHare);
    p.activate(source, { reservePayment: pay(2) });
    expect(object(source).counters.buff ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(source).counters.buff ?? 0).toBe(matching ? 1 : 0);
    advanceToMain(game, p.id, game.state.turn.number);
    if (matching) {
      p.declareAttack(source, q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
    }
    expect(p.card(giantTortoise, { zone: "graveyard" })).toBeDefined();
    expect(game.state.decision).toBeNull();
  });
