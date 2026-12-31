import { advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { gloriousPresence } from "../../HVN/phantasias/glorious-presence.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfAllurement } from "./lesser-boon-of-allurement.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers JuKoCVIvCG-a1 */
describe("Lesser Boon of Allurement — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfAllurement);
});

/** @covers JuKoCVIvCG-a2 */
/** @covers JuKoCVIvCG-a3 */
for (const expired of [true, false])
  it(`discounts the next Phantasia this turn and prices its one-time draw with controlled Phantasias, expired=${expired}`, () => {
    const { game, p, boon, pay, pass, bestow } = pantheon(lesserBoonOfAllurement, {
      reserve: 13,
      zones: { hand: [deepSeaFractal, deepSeaFractal] },
      second: { field: [gloriousPresence] },
    });
    bestow(0);
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    pass();
    if (expired) advanceToMain(game, p.id, game.state.turn.number);
    const cast = (n: number) =>
      p.activate(p.cards(deepSeaFractal, { zone: "hand" })[0]!, { reservePayment: pay(n) });
    for (const n of [expired ? 2 : 0, 2]) {
      expect(() => cast(n === 0 ? 2 : 0)).toThrow();
      cast(n);
      pass();
    }
    const use = (n: number) => p.activateAbility(boon, "JuKoCVIvCG-a3", { reservePayment: pay(n) });
    // The two Fractals and Pantheon Barrier are all Phantasias.
    expect(() => use(1)).toThrow();
    expect(() => use(3)).toThrow();
    const top = p.zone("main-deck")[0]!,
      memory = p.zone("memory").length;
    use(2);
    expect(p.zone("memory")).toHaveLength(memory + 2);
    pass();
    expect(p.zone("memory")).toHaveLength(memory + 3);
    expect(p.zone("memory").at(-1)).toEqual(top);
    expect(() => use(2)).toThrow();
  });
