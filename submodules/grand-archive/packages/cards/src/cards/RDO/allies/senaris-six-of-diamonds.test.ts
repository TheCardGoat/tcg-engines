import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { senarisSixOfDiamonds } from "./senaris-six-of-diamonds.ts";

/** @covers EIpkYYSP3s-a1 */
describe("Senaris, Six of Diamonds — printed keywords", () => {
  proveKeywordGroup({
    card: senarisSixOfDiamonds,
    keywords: [
      {
        name: "spellshroud",
      },
      {
        name: "stealth",
      },
    ],
  });
});

/** @covers EIpkYYSP3s-a2 */
for (const expires of [false, true])
  it(`increases only the next three Suited Spell damage events this turn, expired=${expires}`, () => {
    const { game, p, q, object, pay, activate, used } = cardistryScenario(
      senarisSixOfDiamonds,
      "EIpkYYSP3s-a2",
      6,
      { zones: { hand: [...copies(4, boltOfDiamonds), sparkAlight] } },
    );
    const hero = q.zone("field")[0]!,
      targets = { "target-1": [hero.objectId] };
    activate();
    used();
    if (expires) advanceToMain(game, p.id, game.state.turn.number);
    p.activate(sparkAlight, { targets, reservePayment: pay(2) });
    passEffectsStack(game);
    const initial = object(hero).damage;
    expect(initial).toBe(3);
    for (let n = 1; n <= 4; n++) {
      p.activate(p.cards(boltOfDiamonds, { zone: "hand" })[0]!, {
        targets,
        reservePayment: pay(2),
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(initial + n + (expires ? 0 : 3 * Math.min(n, 3)));
    }
  });
