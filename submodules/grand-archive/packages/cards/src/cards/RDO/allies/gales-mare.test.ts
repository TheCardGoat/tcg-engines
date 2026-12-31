import { describe } from "vitest";
import { galesMare } from "./gales-mare.ts";
import { proveVanillaAlly } from "../../../testing/vanilla-ally.ts";

/** @covers-card flHhosV3nC */
describe("Gale's Mare — printed cost and combat", () => {
  proveVanillaAlly({ card: galesMare, cost: 3, power: 2, life: 3 });
});
