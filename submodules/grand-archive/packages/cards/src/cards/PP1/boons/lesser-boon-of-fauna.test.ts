import { pantheon } from "../../../testing/pantheon.ts";
import { magusInitiate } from "../../PRD/allies/magus-initiate.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { describe, it, expect } from "vitest";
import { lesserBoonOfFauna } from "./lesser-boon-of-fauna.ts";
import { proveClassLockedBoon } from "../../../testing/class-locked-boon.ts";

/** @covers rAWlj4c4Ws-a1 */
describe("Lesser Boon of Fauna — Class Locked", () => {
  proveClassLockedBoon(lesserBoonOfFauna);
});

/** @covers rAWlj4c4Ws-a2 */
for (const [animals, level] of [
  [[], 0],
  [[grayWolf], 1],
  [[woodlandSquirrels, grayWolf], 2],
  [[grayWolf, woodlandSquirrels, grayWolf], 2],
] as const)
  it(`adds ${level} levels for ${animals.length} qualifying allies, excluding other players`, () => {
    const { hero, q, stat, bestow, other } = pantheon(lesserBoonOfFauna, {
      zones: { field: [...animals, magusInitiate] },
      second: { field: [grayWolf] },
    });
    expect(stat(hero, "level")).toBe(0);
    bestow(0);
    expect(stat(hero, "level")).toBe(level);
    expect(stat(q.card(other), "level")).toBe(0);
  });
