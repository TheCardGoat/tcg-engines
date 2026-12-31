import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfRevelry } from "./lesser-boon-of-revelry.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers AOFRjoIHVe-a1 */
describe("Lesser Boon of Revelry — Level Locked", () => {
  proveLevelLockedBoon({ card: lesserBoonOfRevelry, threshold: 1 });
});

/** @covers AOFRjoIHVe-a2 */
/** @covers AOFRjoIHVe-a3 */
for (const initial of ["friendly", "opposing"] as const)
  it(`chooses an ${initial} ally on gain and lets the one-ally player put a buff on their unbuffed ally`, () => {
    const { game, p, q, r, hero, object, boon, pay, pass, bestow, answer } = pantheon(
      lesserBoonOfRevelry,
      { level: 1, reserve: 8, zones: { field: copies(2) }, second: { field: copies(1) } },
    );
    const own = p.cards(woodlandSquirrels, { zone: "field" })[0]!,
      enemy = q.card(woodlandSquirrels);
    bestow(2);
    expect(() => answer([hero.objectId])).toThrow();
    answer([(initial === "friendly" ? own : enemy).objectId]);
    const buff = (ref: typeof own) => object(ref).counters.buff ?? 0;
    expect([buff(own), buff(enemy)]).toEqual(initial === "friendly" ? [1, 0] : [0, 1]);
    const use = (id: typeof p.id) =>
      p.activateAbility(boon, "AOFRjoIHVe-a3", {
        reservePayment: pay(3),
        targets: { "target-player": [id] },
      });
    const before = game.state;
    expect(() => use(p.id)).toThrow();
    expect(() => use(r.id)).toThrow();
    expect(game.state).toEqual(before);
    use(q.id);
    pass();
    if (initial === "friendly") {
      expect(game.state.decision?.playerId).toBe(q.id);
      expect(() => answer([own.objectId])).toThrow();
      answer([enemy.objectId]);
    }
    expect(game.state.decision).toBeNull();
    expect(buff(enemy)).toBe(1);
    expect(buff(own)).toBe(initial === "friendly" ? 1 : 0);
  });
