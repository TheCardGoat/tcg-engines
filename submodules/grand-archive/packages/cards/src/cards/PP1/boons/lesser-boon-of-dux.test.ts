import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfDux } from "./lesser-boon-of-dux.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers QLWT8BnvlU-a1 */
describe("Lesser Boon of Dux — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfDux);
});

/** @covers QLWT8BnvlU-a2 */
for (const opposing of [true, false])
  it(`can foster a chosen ally on either side, opposing=${opposing}`, () => {
    const { p, q, game, hero, object, bestow, answer } = pantheon(lesserBoonOfDux, {
      reserve: 2,
      zones: { field: [woodlandSquirrels] },
      second: { field: [woodlandSquirrels] },
    });
    const selected = (opposing ? q : p).card(woodlandSquirrels, { zone: "field" });
    const unselected = (opposing ? p : q).card(woodlandSquirrels, { zone: "field" });
    bestow(2);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    expect(() => answer([hero.objectId])).toThrow();
    expect(object(selected).states.has("fostered")).toBe(false);
    answer([selected.objectId]);
    expect(object(selected).states.has("fostered")).toBe(true);
    expect(object(unselected).states.has("fostered")).toBe(false);
  });
