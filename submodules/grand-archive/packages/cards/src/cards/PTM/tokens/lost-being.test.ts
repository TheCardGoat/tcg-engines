import { describe } from "vitest";
import { lostBeing } from "./lost-being.ts";
import { proveVanillaTokenAlly } from "../../../testing/vanilla-token-ally.ts";
import { proveVanillaTokenPhantasia } from "../../../testing/vanilla-token-phantasia.ts";

/** @covers-card duzpl7mqXl */
describe("Lost Being — token combat", () => {
  proveVanillaTokenAlly({ card: lostBeing, power: 2, life: 2 });
  proveVanillaTokenPhantasia(lostBeing);
});
