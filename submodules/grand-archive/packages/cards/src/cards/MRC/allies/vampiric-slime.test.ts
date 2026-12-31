import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { describe, it, expect } from "vitest";
import { vampiricSlime } from "./vampiric-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers 597fqr67du-a1 */
describe("Vampiric Slime Pride", () => {
  provePrideAlly({ card: vampiricSlime, power: 2, pride: 3 });
});

/** @covers 597fqr67du-a2 */
for (const matching of [false, true])
  it(`recovers damage from its own hit only, matching=${matching}`, () => {
    const { game, p, q, object, pay } = cardScenario(vampiricSlime, {
      level: 3,
      matching,
      reserve: 3,
      zones: { field: [vampiricSlime, woodlandSquirrels], hand: [nascentBlast] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(nascentBlast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    p.declareAttack(p.card(woodlandSquirrels, { zone: "field" }), foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(3);
    p.declareAttack(p.card(vampiricSlime), foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(3);
    expect(object(hero).damage).toBe(matching ? 1 : 3);
  });
