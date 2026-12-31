import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { voltaicSphere } from "../../FTC/actions/voltaic-sphere.ts";
import { greaterBoonOfAstraeus } from "../../PP1/boons/greater-boon-of-astraeus.ts";
import { spiritOfWater } from "../../DOA/champions/spirit-of-water.ts";
import { spiritOfWind } from "../../DOA/champions/spirit-of-wind.ts";
import { lesserBoonOfRefuge } from "./lesser-boon-of-refuge.ts";
import { it, expect } from "vitest";

/** @covers Wk4Pc7bj21-a1 */
for (const mode of ["normal", "wind", "expired"] as const)
  it(`prevents a finite amount on the selected object using face-up Wind boons and lineage, ${mode}`, () => {
    const { game, p, q, other, object, pay, pass, answer, bestow } = pantheon(lesserBoonOfRefuge, {
      reserve: 10,
      championLine: [enableAllTestElements(mode === "wind" ? spiritOfWind : spiritOfWater)],
      greater: greaterBoonOfAstraeus,
      zones: { hand: copies(4, voltaicSphere) },
    });
    const victim = q.card(other);
    const cast = () => {
      p.activate(p.cards(voltaicSphere, { zone: "hand" })[0]!, {
        reservePayment: pay(2),
        targets: { "target-1": [victim.objectId] },
      });
      pass();
    };
    cast();
    cast();
    expect(q.cards(pantheonBarrier, { zone: "field" })).toHaveLength(0);
    bestow(2);
    expect(() =>
      answer({ targets: { "target-1": [p.card(lesserBoonOfRefuge).objectId] } }),
    ).toThrow();
    answer({ targets: { "target-1": [victim.objectId] } });
    if (mode === "expired") advanceToMain(game, p.id, game.state.turn.number);
    cast();
    expect(object(victim).damage).toBe(mode === "expired" ? 3 : 0);
    cast();
    expect(object(victim).damage).toBe(mode === "expired" ? 6 : mode === "wind" ? 2 : 3);
  });
