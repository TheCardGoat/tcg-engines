import { describe } from "vitest";
import { poweredSwordsman } from "./powered-swordsman.ts";

import { proveDeathPowercell } from "../../../testing/death-powercell.ts";
/** @covers f8uqrptjej-a1 */
describe("powered-swordsman — death Powercell", () =>
  proveDeathPowercell(poweredSwordsman, "f8uqrptjej-a1", { classBonus: true, rested: false }));
