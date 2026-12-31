import { advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { imperialRecruit } from "../../P24/allies/imperial-recruit.ts";
import { seaspriteDiver } from "../../SP4/allies/seasprite-diver.ts";
import { forgelightShieldmaiden } from "../../ALC/allies/forgelight-shieldmaiden.ts";
import { greaterBoonOfDux } from "./greater-boon-of-dux.ts";
import { it, expect } from "vitest";

/** @covers VOgZPEyKt1-a1 */
/** @covers VOgZPEyKt1-a2 */
/** @covers VOgZPEyKt1-a3 */
it("waives elements for a non-advanced Foster ally only while the boon is active", () => {
  const { p, game, pay, pass, bestow } = pantheon(greaterBoonOfDux, {
    reserve: 5,
    enabled: false,
    zones: { hand: [forgelightShieldmaiden, seaspriteDiver] },
  });
  const activate = () => p.activate(forgelightShieldmaiden, { reservePayment: pay(3) });
  const before = game.state;
  expect(activate).toThrow();
  expect(game.state).toEqual(before);
  bestow(0);
  expect(() => p.activate(seaspriteDiver, { reservePayment: pay(4) })).toThrow();
  activate();
  pass();
  expect(p.cards(forgelightShieldmaiden, { zone: "field" })).toHaveLength(1);
});
it("trains only from friendly Foster events and grants power and entry fostering at the second counter", () => {
  const { game, p, q, object, stat, boon, pass, bestow, pay } = pantheon(greaterBoonOfDux, {
    reserve: 5,
    zones: { field: [imperialRecruit, woodlandSquirrels], hand: [imperialRecruit] },
    second: { field: [imperialRecruit, woodlandSquirrels] },
  });
  const ally = p.card(woodlandSquirrels, { zone: "field" }),
    enemy = q.card(woodlandSquirrels, { zone: "field" });
  const training = () => object(boon).counters["named:training"] ?? 0;
  bestow(0);
  advanceToMain(game, q.id);
  expect(object(q.card(imperialRecruit)).states.has("fostered")).toBe(true);
  expect(training()).toBe(0);
  advanceToMain(game, p.id);
  expect(training()).toBe(1);
  expect(stat(ally, "power")).toBe(1);
  const newcomer = p.card(imperialRecruit, { zone: "hand" });
  p.activate(newcomer, { reservePayment: pay(2) });
  pass();
  expect(object(newcomer).states.has("fostered")).toBe(false);
  advanceToMain(game, p.id, game.state.turn.number, true);
  expect(training()).toBe(2);
  expect(stat(ally, "power")).toBe(2);
  expect(stat(enemy, "power")).toBe(1);
  const arriving = p.cards(woodlandSquirrels, { zone: "hand" })[0]!;
  p.activate(arriving);
  pass();
  expect(object(arriving).states.has("fostered")).toBe(true);
  expect(training()).toBe(3);
  expect(stat(arriving, "power")).toBe(2);
  expect(object(ally).states.has("fostered")).toBe(false);
});
