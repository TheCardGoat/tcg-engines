import { pureCytosynth } from "../allies/pure-cytosynth.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { rhesusEradication } from "../actions/rhesus-eradication.ts";
import { elysianTestSubject } from "../tokens/elysian-test-subject.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfElysianBlood } from "./lesser-boon-of-elysian-blood.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers Ss991TWKR9-a1 */
describe("Lesser Boon of Elysian Blood — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfElysianBlood);
});

/** @covers Ss991TWKR9-a2 */
/** @covers Ss991TWKR9-a3 */
it("grants Empower only to controlled Elysian objects and charges increasing costs for returning Elysian cards", () => {
  const { game, p, q, boon, pay, object, pass, bestow } = pantheon(lesserBoonOfElysianBlood, {
    reserve: 8,
    zones: {
      field: [elysianTestSubject, woodlandSquirrels],
      graveyard: [pureCytosynth, rhesusEradication, woodlandSquirrels],
    },
    second: { field: [elysianTestSubject], graveyard: [rhesusEradication] },
  });
  const elysian = p.card(elysianTestSubject, { zone: "field" }),
    ordinary = p.card(woodlandSquirrels, { zone: "field" });
  const empower = (ref: typeof elysian) => p.activateAbility(ref, "granted-hs6az3-a1");
  expect(() => empower(elysian)).toThrow();
  bestow(3);
  expect(() => empower(ordinary)).toThrow();
  expect(() => empower(q.card(elysianTestSubject))).toThrow();
  empower(elysian);
  expect(object(elysian).states.has("rested")).toBe(true);
  pass();
  expect(game.state.players[p.id]!.states.empower).toBe(1);
  expect(() => empower(elysian)).toThrow();
  const use = (ref: typeof elysian, cost: number) =>
    p.activateAbility(boon, "Ss991TWKR9-a3", {
      reservePayment: pay(cost),
      targets: { "target-card": [ref.objectId] },
    });
  for (const bad of [
    q.card(rhesusEradication),
    elysian,
    p.card(woodlandSquirrels, { zone: "graveyard" }),
  ])
    expect(() => use(bad, 2)).toThrow();
  for (const [card, cost] of [
    [pureCytosynth, 2],
    [rhesusEradication, 3],
  ] as const) {
    const target = p.card(card, { zone: "graveyard" }),
      deck = p.zone("main-deck");
    expect(() => use(target, cost - 1)).toThrow();
    use(target, cost);
    expect(object(target).zone).toBe("graveyard");
    pass();
    expect(p.zone("main-deck")).toEqual([target, ...deck]);
  }
});
