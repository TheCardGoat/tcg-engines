import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { coreFractal } from "../tokens/core-fractal.ts";
import { deepSeaFractal } from "../../FTC/phantasias/deep-sea-fractal.ts";
import { lesserBoonOfFractals } from "./lesser-boon-of-fractals.ts";
import { it, expect } from "vitest";

/** @covers j0zgnD8pP5-a1 */
/** @covers j0zgnD8pP5-a2 */
for (const [count, cost] of [
  [0, 10],
  [1, 7],
  [3, 1],
  [4, 0],
] as const)
  it(`counts only the controller's ${count} Fractals and creates two rested tokens`, () => {
    const { game, p, q, object, command, bestow } = pantheon(lesserBoonOfFractals, {
      reserve: 11,
      definitions: [coreFractal],
      zones: { field: [...copies(count, deepSeaFractal), woodlandSquirrels] },
      second: { field: [deepSeaFractal] },
    });
    const before = game.state;
    expect(p.tryExecute(command(cost + 1)).ok).toBe(false);
    expect(game.state).toEqual(before);
    bestow(cost);
    expect(p.zone("memory")).toHaveLength(cost);
    const summoned = p.cards(coreFractal, { zone: "field" });
    expect(summoned).toHaveLength(2);
    for (const entry of summoned) expect(object(entry).states.has("rested")).toBe(true);
    expect(q.cards(coreFractal, { zone: "field" })).toHaveLength(0);
    expect(
      p.cards(deepSeaFractal, { zone: "field" }).every((ref) => !object(ref).states.has("rested")),
    ).toBe(true);
  });
