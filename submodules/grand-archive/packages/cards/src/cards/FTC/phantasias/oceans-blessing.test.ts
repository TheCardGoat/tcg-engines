import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { oceansBlessing } from "./oceans-blessing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers 4muq2r6v37-a3 */
describe("Ocean's Blessing — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: oceansBlessing });
});

/** @covers 4muq2r6v37-a1 */
describe("Ocean's Blessing — Link", () => {
  proveIntrinsicLink({
    card: oceansBlessing,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers 4muq2r6v37-a2 */
it("adds one life and Taunt to only the linked ally and restricts an opposing attack", () => {
  const { game, p, q, pay, stat, object } = cardScenario(oceansBlessing, {
    reserve: 2,
    zones: { hand: [oceansBlessing], field: [giantTortoise, blitzMage] },
    opponent: { field: [blitzMage], "main-deck": copies(3) },
  });
  const host = p.card(giantTortoise),
    other = p.card(blitzMage);
  const taunt = (c: typeof host) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(c)).some(
      (k) => k.name === "taunt",
    );
  p.activate(oceansBlessing, {
    reservePayment: pay(2),
    targets: { "intrinsic-link-target": [host.objectId] },
  });
  expect(stat(host, "life")).toBe(6);
  passEffectsStack(game);
  expect(stat(host, "life")).toBe(7);
  expect(taunt(host)).toBe(true);
  expect(taunt(other)).toBe(false);
  advanceToMain(game, q.id);
  expect(() => q.declareAttack(q.card(blitzMage), p.zone("field")[0]!)).toThrow();
  q.declareAttack(q.card(blitzMage), host);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(host.objectId)).toBe(3);
});
