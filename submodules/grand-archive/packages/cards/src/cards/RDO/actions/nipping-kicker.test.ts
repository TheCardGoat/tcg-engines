import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { nippingKicker } from "./nipping-kicker.ts";
import { it, expect } from "vitest";

/** @covers UBB1DWYDeS-a1 */
for (const expire of [true, false])
  it(`modifies only the next matching Suited Spell damage to the chosen unit, expired=${expire}`, () => {
    const { game, p, q, object, pay } = cardScenario(nippingKicker, {
      reserve: 11,
      zones: {
        hand: [nippingKicker, nascentBlast, ...copies(3, boltOfDiamonds)],
        "main-deck": copies(4),
      },
      opponent: { "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    const cast = (c: typeof hero, target: typeof hero, cost: number) => {
      p.activate(c, { targets: { "target-1": [target.objectId] }, reservePayment: pay(cost) });
      passEffectsStack(game);
    };
    cast(p.card(nippingKicker), foe, 2);
    if (expire) advanceToMain(game, p.id, game.state.turn.number);
    cast(p.card(nascentBlast), foe, 3);
    expect(object(foe).damage).toBe(3);
    const [first, second, third] = p.cards(boltOfDiamonds);
    cast(first!, hero, 2);
    expect(object(hero).damage).toBe(1);
    cast(second!, foe, 2);
    expect(object(foe).damage).toBe(expire ? 4 : 7);
    cast(third!, foe, 2);
    expect(object(foe).damage).toBe(expire ? 5 : 8);
  });
