import { describe } from "vitest";
import { babySlime } from "./baby-slime.ts";
import { proveVanillaTokenAlly } from "../../../testing/vanilla-token-ally.ts";

/** @covers-card bdPYKwzWt5 */
describe("Baby Slime — token combat", () => {
  proveVanillaTokenAlly({ card: babySlime, power: 1, life: 1 });
});
