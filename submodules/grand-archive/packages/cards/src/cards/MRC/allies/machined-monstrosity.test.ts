import { describe } from "vitest";
import { machinedMonstrosity } from "./machined-monstrosity.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers 214upufooz-a1 */
describe("Machined Monstrosity Pride", () => {
  provePrideAlly({ card: machinedMonstrosity, power: 4, pride: 4 });
});

import { proveDeathPowercell } from "../../../testing/death-powercell.ts";
/** @covers 214upufooz-a2 */
describe("machined-monstrosity — death Powercell", () =>
  proveDeathPowercell(machinedMonstrosity, "214upufooz-a2", { classBonus: true, rested: true }));
