import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { nullifyingMirror } from "./nullifying-mirror.ts";
import { it, expect } from "vitest";

/** @covers pol1nz0j1n-a1 */
it("temporarily replaces all elements in the targeted opponent's memory, including cards added later", () => {
  const { p, q, game, object } = cardScenario(nullifyingMirror, {
    firstPlayer: "playerTwo",
    zones: { field: [nullifyingMirror], memory: [giantTortoise], "main-deck": copies(3) },
    opponent: {
      memory: [giantTortoise, elucidatePlans],
      hand: [blitzMage, ...copies(3, whirlwindThreads)],
    },
  });
  const mirror = p.card(nullifyingMirror),
    water = q.card(giantTortoise),
    luxem = q.card(elucidatePlans),
    own = p.card(giantTortoise),
    payment = q.cards(whirlwindThreads);
  const elements = (ref: typeof own) =>
    deriveGrandArchiveCharacteristics(object(ref), {
      program: game.program,
      state: game.state,
      controllerId: p.id,
      bindings: {},
    }).elements;
  q.pass();
  expect(() =>
    p.activateAbility(mirror, "pol1nz0j1n-a1", { targets: { "target-opponent": [p.id] } }),
  ).toThrow();
  p.activateAbility(mirror, "pol1nz0j1n-a1", { targets: { "target-opponent": [q.id] } });
  expect(object(mirror).states.has("rested")).toBe(true);
  expect(elements(water)).toEqual(["WATER"]);
  passEffectsStack(game);
  q.activate(blitzMage, {
    reservePayment: payment.map((c) => ({ kind: "card" as const, cardId: c.objectId })),
  });
  passEffectsStack(game);
  for (const card of [water, luxem, ...payment]) expect(elements(card)).toEqual(["NORM"]);
  expect(elements(own)).toEqual(["WATER"]);
  advanceToMain(game, p.id);
  expect(elements(water)).toEqual(["WATER"]);
  expect(elements(luxem)).toEqual(["LUXEM"]);
  expect(elements(payment[0]!)).toEqual(["WIND"]);
});
