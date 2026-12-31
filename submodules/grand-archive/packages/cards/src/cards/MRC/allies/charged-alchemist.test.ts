import { describe } from "vitest";
import { provePowercellBonus } from "../../../testing/powercell-bonus.ts";
import { provePowercellStats } from "../../../testing/powercell-scenario.ts";
import { chargedAlchemist } from "./charged-alchemist.ts";

/** @covers v4vm4kj3q2-a1 */
provePowercellStats(chargedAlchemist, {
  minimum: 1,
  power: 2,
  life: 1,
  levelBonus: 1,
  classBonus: true,
});

describe("chargedAlchemist with and without a Powercell", () =>
  provePowercellBonus(chargedAlchemist, 2, true));
