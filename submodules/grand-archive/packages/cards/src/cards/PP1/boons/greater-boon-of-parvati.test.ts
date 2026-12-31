import { advanceToMain } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfParvati } from "./greater-boon-of-parvati.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers WOTtcgwVc9-a1 @covers WOTtcgwVc9-a2 */
describe("Greater Boon of Parvati — Level Locked", () => {
  proveLevelLockedBoon({ card: greaterBoonOfParvati, threshold: 2, drawOnGain: 1 });
});

/** @covers WOTtcgwVc9-a3 */
for (const expires of [false, true])
  it(`grants controlled Regalia a rest cost to prevent the next one damage this turn, expired=${expires}`, () => {
    const { game, p, q, other, object, pay, pass, bestow } = pantheon(greaterBoonOfParvati, {
      level: 2,
      reserve: 12,
      zones: { hand: copies(4, voltaicSphere), field: [trainingSword, woodlandSquirrels] },
      second: { field: [trainingSword] },
    });
    const weapon = p.card(trainingSword),
      victim = q.card(other);
    const guard = (source = weapon, ref = victim) =>
      p.activateAbility(source, "granted-9yeqnp-a1", { targets: { "target-1": [ref.objectId] } });
    const cast = () => {
      p.activate(p.cards(voltaicSphere, { zone: "hand" })[0]!, {
        reservePayment: pay(2),
        targets: { "target-1": [victim.objectId] },
      });
      pass();
    };
    expect(() => guard()).toThrow();
    bestow(4);
    cast();
    cast();
    expect(q.cards(pantheonBarrier, { zone: "field" })).toHaveLength(0);
    for (const illegal of [
      () => guard(weapon, weapon),
      () => guard(p.card(woodlandSquirrels, { zone: "field" })),
      () => guard(q.card(trainingSword)),
    ])
      expect(illegal).toThrow();
    guard();
    expect(object(weapon).states.has("rested")).toBe(true);
    pass();
    expect(() => guard()).toThrow();
    if (expires) advanceToMain(game, p.id, game.state.turn.number);
    cast();
    expect(object(victim).damage).toBe(expires ? 3 : 2);
    cast();
    expect(object(victim).damage).toBe(expires ? 6 : 5);
  });
