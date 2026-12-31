import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { lorraineWanderingWarrior } from "../../DEMO22/champions/lorraine-wandering-warrior.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { orbOfSealing } from "./orb-of-sealing.ts";
import { it, expect } from "vitest";

/** @covers mekutzp19y-a1 */
/** @covers mekutzp19y-a2 */
for (const count of [0, 1, 2])
  it(`seals ${count} cards in one banishment and unseals both players' cards on departure`, () => {
    const hidden = entryConditionResponse("hidden", {
      kind: "set-card-facing",
      subject: {
        kind: "each",
        collection: {
          zones: ["banishment"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ACTION"] },
        },
      },
      facing: "face-down",
    });
    const { game, p, q, object, pay } = cardScenario(orbOfSealing, {
      reserve: 3,
      zones: {
        field: [orbOfSealing, orbOfSealing],
        hand: [hidden, reduceToAsh],
        banishment: [giantTortoise, blitzMage, trainingSword, lorraineWanderingWarrior, fireball],
      },
      opponent: { banishment: [giantTortoise, blitzMage] },
    });
    const [first, second] = p.cards(orbOfSealing),
      own = p.card(giantTortoise),
      mage = p.card(blitzMage),
      foe = q.card(giantTortoise),
      other = q.card(blitzMage),
      secret = p.card(fireball);
    p.activate(hidden);
    passEffectsStack(game);
    expect(object(secret).facing).toBe("face-down");
    const use = (source: typeof own, cards: (typeof own)[]) =>
      p.activateAbility(source, "mekutzp19y-a1", {
        targets: { "target-1": cards.map((c) => c.objectId) },
      });
    const before = game.state;
    for (const bad of [
      [own, own],
      [own, foe],
      [p.card(trainingSword)],
      [p.card(lorraineWanderingWarrior)],
      [secret],
      [own, mage, foe],
    ])
      expect(() => use(first!, bad)).toThrow();
    expect(game.state).toEqual(before);
    use(first!, [own, mage].slice(0, count));
    expect(object(first!).states.has("rested")).toBe(true);
    expect(object(own).facing).toBe("face-up");
    passEffectsStack(game);
    if (count) expect(() => use(second!, [own])).toThrow();
    use(second!, [foe, other]);
    passEffectsStack(game);
    const state = (ref: typeof own) => [
      object(ref).facing,
      object(ref).counters["named:seal"] ?? 0,
    ];
    const sealed = ["face-down", 1],
      clear = ["face-up", 0];
    expect([own, mage, foe, other].map(state)).toEqual([
      count >= 1 ? sealed : clear,
      count === 2 ? sealed : clear,
      sealed,
      sealed,
    ]);
    p.activate(reduceToAsh, { reservePayment: pay(3), targets: { "target-1": [first!.objectId] } });
    passEffectsStack(game);
    expect(object(first!).zone).toBe("banishment");
    expect(object(second!).zone).toBe("field");
    expect([own, mage, foe, other].map(state)).toEqual([clear, clear, clear, clear]);
    expect(state(secret)).toEqual(["face-down", 0]);
  });
