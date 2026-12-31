import { describe } from "vitest";
import { inquisitiveMagician } from "./inquisitive-magician.ts";
import { proveOptionalRevealEntry } from "../../../testing/optional-reveal-entry.ts";

/** @covers cbxpjya4u1-a1 */
describe("Inquisitive Magician — reveal two Mage cards for enlighten", () => {
  proveOptionalRevealEntry({ card: inquisitiveMagician, printedCost: 3, reward: "enlighten" });
});
