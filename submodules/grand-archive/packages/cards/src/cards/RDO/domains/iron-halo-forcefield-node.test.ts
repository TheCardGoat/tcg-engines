import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { galesMare } from "../allies/gales-mare.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { manufactureCell } from "../../MRC/actions/manufacture-cell.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { ironHaloForcefieldNode } from "./iron-halo-forcefield-node.ts";
import { it, expect } from "vitest";

/** @covers 8GTa6NS2RG-a2 */
for (const n of [0, 1, 2, 3])
  it(`gains at most two durability at its controller's end, tokens=${n}`, () => {
    const { p, q, game, pay, object } = cardScenario(ironHaloForcefieldNode, {
      reserve: 6,
      definitions: [powercell],
      zones: {
        field: [ironHaloForcefieldNode, giantTortoise],
        hand: copies(n, manufactureCell),
        "main-deck": copies(3),
      },
      opponent: { field: [powercell], "main-deck": copies(3) },
    });
    const halo = p.card(ironHaloForcefieldNode);
    for (const card of p.cards(manufactureCell)) {
      p.activate(card, { reservePayment: pay(2) });
      passEffectsStack(game);
    }
    expect(p.cards(powercell, { zone: "field" })).toHaveLength(n);
    advanceToPhase(game, p.id, "end");
    expect(object(halo).counters.durability).toBe(3);
    passEffectsStack(game);
    expect(object(halo).counters.durability).toBe(3 + Math.min(n, 2));
    advanceToPhase(game, q.id, "end");
    passEffectsStack(game);
    expect(object(halo).counters.durability).toBe(3 + Math.min(n, 2));
  });

/** @covers 8GTa6NS2RG-a1 */
for (const recipient of ["ally", "champion", "source", "enemy"])
  it(`prevents two from each hit on another controlled object, target=${recipient}`, () => {
    const { game, p, q, object, pay } = cardScenario(ironHaloForcefieldNode, {
      reserve: 3,
      firstPlayer: recipient === "enemy" ? "playerOne" : "playerTwo",
      zones: { field: [ironHaloForcefieldNode, giantTortoise], hand: [nascentBlast] },
      opponent: { field: [giantTortoise, blitzMage, galesMare] },
    });
    const halo = p.card(ironHaloForcefieldNode);
    if (recipient === "enemy") {
      const foe = q.card(giantTortoise);
      p.activate(nascentBlast, { targets: { "target-1": [foe.objectId] }, reservePayment: pay(3) });
      passEffectsStack(game);
      expect(game.markedDamage(foe.objectId)).toBe(3);
    } else {
      const target =
        recipient === "ally"
          ? p.card(giantTortoise)
          : recipient === "source"
            ? halo
            : p.zone("field")[0]!;
      q.declareAttack(galesMare, target);
      game.resolveCombatWithoutRetaliation();
      if (recipient === "source") expect(object(halo).counters.durability).toBe(1);
      else {
        expect(game.markedDamage(target.objectId)).toBe(0);
        q.declareAttack(blitzMage, target);
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(target.objectId)).toBe(1);
      }
    }
  });
