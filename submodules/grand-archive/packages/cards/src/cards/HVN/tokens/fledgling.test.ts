import { describe } from "vitest";
import { fledgling } from "./fledgling.ts";
import { proveVanillaTokenAlly } from "../../../testing/vanilla-token-ally.ts";

/** @covers-card oswzpvvog0 */
describe("Fledgling — zero-power token combat", () => {
  proveVanillaTokenAlly({ card: fledgling, power: 0, life: 1 });
});
