import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { exposeDarkness } from "../../DTR/actions/expose-darkness.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { spurredGallop } from "./spurred-gallop.ts";
import { it, expect } from "vitest";

/** @covers 8iNWBAkqkS-a1 */
/** @covers 8iNWBAkqkS-a2 */
for (const expired of [true, false])
  it(`gives one eligible activation fast timing within this turn, expired=${expired}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(spurredGallop, {
      firstPlayer: "playerTwo",
      reserve: 10,
      zones: {
        hand: [spurredGallop, ordinaryHorse, ordinaryHorse, blitzMage, exposeDarkness],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const [first, second] = p.cards(ordinaryHorse),
      top = p.zone("main-deck")[0]!;
    q.pass();
    activateFor(spurredGallop, 2);
    passEffectsStack(game);
    expect(object(top).zone).toBe("memory");
    if (expired) {
      advanceToMain(game, p.id);
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
      const before = game.state;
      expect(() => p.activate(first!, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      expect(game.state).toEqual(before);
      passEffectsStack(game);
      activateFor(first!, 3);
      passEffectsStack(game);
    } else {
      q.pass();
      expect(() => p.activate(blitzMage, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      p.activate(exposeDarkness, {
        reservePayment: pay(1),
        targets: { "target-1": [p.zone("field")[0]!.objectId] },
      });
      activateFor(first!, 1);
      const before = game.state;
      expect(() => p.activate(second!, { reservePayment: pay(3) })).toThrow(/speed|slow|timing/i);
      expect(game.state).toEqual(before);
      passEffectsStack(game);
      advanceToMain(game, p.id);
    }
    expect(object(first!).zone).toBe("field");
    activateFor(second!, 3);
    passEffectsStack(game);
    expect(object(second!).zone).toBe("field");
  });
