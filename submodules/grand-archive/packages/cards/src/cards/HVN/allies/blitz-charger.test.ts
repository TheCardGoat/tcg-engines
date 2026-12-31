import { describe } from "vitest";
import { blitzCharger } from "./blitz-charger.ts";
import { proveVanillaAlly } from "../../../testing/vanilla-ally.ts";

/** @covers-card qxgqqotfxp */
describe("Blitz Charger — printed cost and combat", () => {
  proveVanillaAlly({ card: blitzCharger, cost: 3, power: 3, life: 1 });
});
