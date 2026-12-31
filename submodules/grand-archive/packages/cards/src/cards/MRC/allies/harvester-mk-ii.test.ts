import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { disintegrate } from "../../P26/actions/disintegrate.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { powercell } from "../tokens/powercell.ts";
import { harvesterMkIi } from "./harvester-mk-ii.ts";
import { it, expect } from "vitest";

/** @covers ttkat9hreq-a1 */
for (const mode of ["self", "other", "wrong type", "enemy", "banish", "together"])
  it(`summons a Powercell per friendly Automaton death, ${mode}`, () => {
    const kill = removeAllies(
      mode === "enemy" ? "opponent" : "controller",
      mode === "banish" ? "banish-object" : "destroy",
    );
    const { game, p, q, object, pay } = cardScenario(harvesterMkIi, {
      reserve: 8,
      definitions: [powercell],
      zones: {
        field: [harvesterMkIi, productionCrawldroid, blitzMage],
        hand: [kill, disintegrate],
      },
      opponent: { field: [productionCrawldroid] },
    });
    if (mode === "enemy" || mode === "banish" || mode === "together") p.activate(kill);
    else
      p.activate(disintegrate, {
        reservePayment: pay(8),
        targets: {
          "target-1": [
            p.card(
              mode === "self" ? harvesterMkIi : mode === "other" ? productionCrawldroid : blitzMage,
            ).objectId,
          ],
        },
      });
    passEffectsStack(game);
    const order = currentDecision(game);
    if (order?.kind === "order-triggered-abilities") {
      answerDecision(game, "order-triggered-abilities", order.pendingTriggerIds);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    const cells = p.cards(powercell, { zone: "field" });
    expect(cells).toHaveLength(mode === "together" ? 2 : ["self", "other"].includes(mode) ? 1 : 0);
    expect(q.cards(powercell)).toHaveLength(0);
    for (const cell of cells)
      expect(object(cell)).toMatchObject({ controllerId: p.id, isToken: true });
  });
