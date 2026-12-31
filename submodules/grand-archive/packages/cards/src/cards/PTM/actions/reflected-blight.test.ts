import { curseScenario } from "../../../testing/curse-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reflectedBlight } from "./reflected-blight.ts";
import { it, expect } from "vitest";

/** @covers 1leLWsgBkb-a1 */
it("moves friendly graveyard cards first, then adds a Curse and counts the updated lineage", () => {
  const { p, q, game, pay, object } = curseScenario(reflectedBlight, {
    hostile: 1,
    reserve: 2,
    zones: { hand: copies(2, reflectedBlight), graveyard: copies(2, giantTortoise) },
    opponent: { graveyard: [giantTortoise] },
  });
  const hero = p.zone("field")[0]!,
    foe = q.card(giantTortoise);
  const targets = p.cards(giantTortoise, { zone: "graveyard" });
  for (const [i, card] of p.cards(reflectedBlight).entries()) {
    const use = (target: typeof card) =>
      p.activate(card, { reservePayment: pay(1), targets: { "target-card": [target.objectId] } });
    const before = game.state;
    for (const invalid of [hero, foe, card]) {
      expect(() => use(invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    const target = targets[i]!;
    use(target);
    expect(object(target).zone).toBe("graveyard");
    passEffectsStack(game);
    expect(object(target).zone).toBe("memory");
    expect(object(card)).toMatchObject({ zone: "inner-lineage", hostId: hero.objectId });
    expect(object(hero).damage).toBe(i === 0 ? 1 : 3);
  }
  expect(object(foe).zone).toBe("graveyard");
});
