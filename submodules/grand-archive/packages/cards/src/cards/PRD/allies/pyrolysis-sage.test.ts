import { describe } from "vitest";
import { pyrolysisSage } from "./pyrolysis-sage.ts";
import { proveOptionalFireBanishEntry } from "../../../testing/optional-fire-banish-entry.ts";
/** @covers VJdQQmnL2Z-a1 */
describe("Pyrolysis Sage — optional Fire banishment", () =>
  proveOptionalFireBanishEntry(pyrolysisSage, 2, true));
