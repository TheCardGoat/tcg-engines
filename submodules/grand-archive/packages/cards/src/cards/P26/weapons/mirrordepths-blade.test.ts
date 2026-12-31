import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { mirrordepthsBlade } from "./mirrordepths-blade.ts";
import { it, expect } from "vitest";

/** @covers efTHWeXscP-a1 */
for (const mill of [true, false])
  it(`looks at the top card on banish, then keeps it or puts it in the graveyard, mill=${mill}`, () => {
    const { game, p, object, pay } = cardScenario(mirrordepthsBlade, {
      reserve: 3,
      zones: {
        field: [mirrordepthsBlade],
        hand: [reduceToAsh],
        "main-deck": [giantTortoise, blitzMage],
      },
    });
    const sword = p.card(mirrordepthsBlade),
      [top, next] = p.zone("main-deck");
    p.activate(reduceToAsh, { reservePayment: pay(3), targets: { "target-1": [sword.objectId] } });
    passEffectsStack(game);
    expect(object(sword).zone).toBe("banishment");
    expect(
      game.state.eventHistory.some(
        (event) =>
          event.type === "cards-looked-at" &&
          event.objectIds.length === 1 &&
          event.objectIds[0] === top!.objectId,
      ),
    ).toBe(true);
    expect(object(top!).zone).toBe("main-deck");
    answerDecision(game, "resolve-optional-effect", mill);
    passEffectsStack(game);
    expect(object(top!).zone).toBe(mill ? "graveyard" : "main-deck");
    expect(p.zone("main-deck")[0]!.objectId).toBe((mill ? next : top)!.objectId);
  });
