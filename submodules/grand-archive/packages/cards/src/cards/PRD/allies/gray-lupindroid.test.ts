import { describe } from "vitest";
import { grayLupindroid } from "./gray-lupindroid.ts";
import { proveOptionalSacrificeEntry } from "../../../testing/optional-sacrifice-entry.ts";
/** @covers qQ7DxBj1J0-a2 */
describe("Gray Lupindroid — Tamer sacrifice for buff and memory draw", () => {
  proveOptionalSacrificeEntry(grayLupindroid, "buff-memory");
});
