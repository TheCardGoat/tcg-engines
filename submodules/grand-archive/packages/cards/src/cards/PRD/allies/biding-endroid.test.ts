import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { bidingEndroid } from "./biding-endroid.ts";
import { it, expect } from "vitest";

/** @covers mBxHYyldS6-a1 */
for (const [own, second, third] of [
  [4, 4, 4],
  [5, 4, 4],
  [0, 5, 0],
  [4, 0, 5],
  [0, 0, 0],
] as const)
  it(`checks every material deck, sizes=${own}/${second}/${third}`, () => {
    const deck = (n: number) => ({ "material-deck": copies(n, trainingSword) });
    const { p, stat } = pantheon(bidingEndroid, {
      zones: { field: [bidingEndroid], ...deck(own) },
      second: deck(second),
      third: deck(third),
    });
    const bonus = Math.max(own, second, third) <= 4 ? 3 : 0;
    expect(stat(p.card(bidingEndroid), "power")).toBe(1 + bonus);
    expect(stat(p.card(bidingEndroid), "life")).toBe(2 + bonus);
  });
