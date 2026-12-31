import { describe } from "vitest";
import { provePowercellBonus } from "../../../testing/powercell-bonus.ts";
import { provePowercellStats } from "../../../testing/powercell-scenario.ts";
import { chargedMannequin } from "./charged-mannequin.ts";

/** @covers alegbscxwj-a1 */
provePowercellStats(chargedMannequin, { minimum: 1, power: 1, life: 3 });

describe("chargedMannequin with and without a Powercell", () =>
  provePowercellBonus(chargedMannequin, 1, false));
