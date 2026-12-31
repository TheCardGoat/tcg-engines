import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { broochXUltra } from "./brooch-x-ultra.ts";

/** @covers 3Gx9ByIl9t-a1 */
describe("Brooch X Ultra — Link", () => {
  proveIntrinsicLink({
    card: broochXUltra,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers 3Gx9ByIl9t-a2 */
for (const empty of [true, false])
  it(`grants two power to the linked ally and draws only after banishment, empty memory=${empty}`, () => {
    const { game, p, q, pay, object, stat } = cardScenario(broochXUltra, {
      reserve: 2,
      zones: { field: [giantTortoise, blitzMage], hand: [broochXUltra], "main-deck": copies(5) },
      opponent: { "main-deck": copies(3) },
    });
    const host = p.card(giantTortoise),
      other = p.card(blitzMage),
      foe = q.zone("field")[0]!;
    p.activate(broochXUltra, {
      reservePayment: pay(2),
      targets: { "intrinsic-link-target": [host.objectId] },
    });
    passEffectsStack(game);
    if (empty) advanceToMain(game, p.id, game.state.turn.number);
    const top = p.zone("main-deck")[0]!;
    expect(stat(host, "power")).toBe(3);
    expect(stat(other, "power")).toBe(3);
    p.declareAttack(other, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(top).zone).toBe("main-deck");
    expect(p.zone("memory")).toHaveLength(empty ? 0 : 2);
    p.declareAttack(host, foe);
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("memory")).toHaveLength(empty ? 0 : 1);
    expect(p.zone("banishment")).toHaveLength(empty ? 0 : 1);
    expect(object(top).zone).toBe(empty ? "main-deck" : "hand");
    expect(object(foe).damage).toBe(6);
  });
