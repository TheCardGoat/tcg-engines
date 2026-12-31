import { advanceToMain } from "../../../testing/decisions.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { refurbish } from "../../DOA/actions/refurbish.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfNuwa } from "./lesser-boon-of-nuwa.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers CW73nq8jCR-a1 */
describe("Lesser Boon of Nuwa — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfNuwa);
});

/** @covers CW73nq8jCR-a2 */
it("generates Refurbish into its controller's memory independently of the deck", () => {
  const { p, q, bestow, object } = pantheon(lesserBoonOfNuwa, {
    reserve: 2,
    definitions: [refurbish],
  });
  const deck = p.zone("main-deck");
  expect(p.cards(refurbish)).toHaveLength(0);
  bestow(2);
  expect(p.zone("main-deck")).toEqual(deck);
  expect(p.zone("memory")).toHaveLength(3);
  expect(object(p.card(refurbish, { zone: "memory" })).ownerId).toBe(p.id);
  expect(q.cards(refurbish)).toHaveLength(0);
});

/** @covers CW73nq8jCR-a3 */
it("grants the chosen weapon one power only from a Craft activation and only until turn end", () => {
  const { game, p, q, stat, bestow, pay, pass, answer } = pantheon(lesserBoonOfNuwa, {
    reserve: 6,
    definitions: [refurbish],
    zones: { field: [trainingSword], hand: [refurbish] },
    second: { field: [trainingSword] },
  });
  const own = p.card(trainingSword),
    other = q.card(trainingSword);
  bestow(2);
  const starting = 1;
  expect(stat(other, "power")).toBe(starting);
  expect(stat(own, "power")).toBe(starting);
  p.activate(p.card(refurbish, { zone: "hand" }), {
    reservePayment: pay(4),
    targets: { "target-1": [own.objectId] },
  });
  pass();
  expect(game.state.decision?.kind).toBe("announce-triggered-ability");
  answer({ targets: { "target-1": [other.objectId] } });
  expect(stat(own, "power")).toBe(starting);
  expect(stat(other, "power")).toBe(starting + 1);
  advanceToMain(game, q.id);
  expect(stat(other, "power")).toBe(starting);
});
