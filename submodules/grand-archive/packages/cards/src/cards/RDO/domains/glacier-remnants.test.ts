import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { glacierRemnants } from "./glacier-remnants.ts";
import { it, expect } from "vitest";

/** @covers vftUL7ZjFM-a1 */
for (const chosen of [0, 1, 2])
  it(`chooses up to two durability and recovers the amount actually removed, chosen=${chosen}`, () => {
    const { p, game, object, pay } = cardScenario(glacierRemnants, {
      reserve: 3,
      zones: { field: [glacierRemnants], hand: [nascentBlast], "main-deck": copies(3) },
      opponent: { "main-deck": copies(4) },
    });
    const source = p.card(glacierRemnants),
      hero = p.zone("field")[0]!;
    p.activate(nascentBlast, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
    passEffectsStack(game);
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    passEffectsStack(game);
    const select = (amount: number, ref = source) =>
      answerDecision(game, "resolve-counter-allocation", {
        allocations: amount ? [{ objectId: ref.objectId, amount }] : [],
      });
    expect(() => select(3)).toThrow();
    expect(() => select(1, hero)).toThrow();
    select(chosen);
    passEffectsStack(game);
    expect(object(source).counters.durability).toBe(6 - chosen);
    expect(object(hero).damage).toBe(3 - chosen);
  });
