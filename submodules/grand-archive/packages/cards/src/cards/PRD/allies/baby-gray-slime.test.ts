import { describe } from "vitest";
import { babyGraySlime } from "./baby-gray-slime.ts";
import { proveOptionalRevealEntry } from "../../../testing/optional-reveal-entry.ts";

/** @covers 0hsncz1fz2-a2 */
describe("Baby Gray Slime — reveal two Slime cards to draw", () => {
  proveOptionalRevealEntry({ card: babyGraySlime, printedCost: 2, reward: "draw" });
});
