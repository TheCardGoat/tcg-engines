import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { bannerOfAres } from "./banner-of-ares.ts";
import { it, expect } from "vitest";

/** @covers d770iLKEKx-a1 */
/** @covers d770iLKEKx-a2 */
it("adds refinement on activation up to four and buffs each friendly Wind ally starting with the fourth", () => {
  const { game, p, q, pay, object } = cardScenario(bannerOfAres, {
    reserve: 18,
    zones: { field: [bannerOfAres], hand: [...copies(5, galesMare), blitzMage] },
    opponent: { hand: [galesMare, ...copies(3)], "main-deck": copies(3) },
  });
  const banner = p.card(bannerOfAres),
    allies = p.cards(galesMare);
  for (const [i, ally] of allies.entries()) {
    p.activate(ally, { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(banner).counters["named:refinement"]).toBe(Math.min(4, i + 1));
    expect(object(ally).counters.buff ?? 0).toBe(i >= 3 ? 1 : 0);
  }
  p.activate(blitzMage, { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(object(p.card(blitzMage)).counters.buff ?? 0).toBe(0);
  advanceToMain(game, q.id);
  q.activate(galesMare, {
    reservePayment: q
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
  });
  passEffectsStack(game);
  expect(object(q.card(galesMare)).counters.buff ?? 0).toBe(0);
  expect(allies.map((a) => object(a).counters.buff ?? 0)).toEqual([0, 0, 0, 1, 1]);
});
