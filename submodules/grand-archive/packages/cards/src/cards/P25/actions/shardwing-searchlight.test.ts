import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { automatedGardener } from "../../ALC/allies/automated-gardener.ts";
import { describe, it, expect } from "vitest";
import { shardwingSearchlight } from "./shardwing-searchlight.ts";
import { memoriteShardwing } from "../../PTM/tokens/memorite-shardwing.ts";
import { proveSummonAction } from "../../../testing/summon-action.ts";

/** @covers 8bRp3n2IAn-a1 */
describe("shardwingSearchlight", () => {
  proveSummonAction({
    card: shardwingSearchlight,
    cost: 3,
    tokens: [{ card: memoriteShardwing, count: 1 }],
  });
});

/** @covers 8bRp3n2IAn-a2 */
/** @covers 8bRp3n2IAn-a3 */
for (const sheen of [3, 4, 5])
  it(`summons a second Shardwing at four and grants on-hit sheen for this turn at ${sheen}`, () => {
    const { game, p, object, pay, foe } = sheenScenario(sheen, {
      definitions: [memoriteShardwing],
      zones: { hand: [shardwingSearchlight], field: [memoriteShardwing, automatedGardener] },
    });
    const original = p.card(memoriteShardwing);
    p.activate(shardwingSearchlight, { reservePayment: pay(3) });
    passEffectsStack(game);
    const birds = p.cards(memoriteShardwing, { zone: "field" });
    expect(birds).toHaveLength(sheen >= 4 ? 3 : 2);
    for (const attacker of [p.card(automatedGardener), original]) {
      p.declareAttack(attacker, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).counters["named:sheen"] ?? 0).toBe(attacker === original ? 1 : 0);
    }
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(birds.at(-1)!, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).counters["named:sheen"]).toBe(1);
  });
