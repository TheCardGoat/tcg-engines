import { describe } from "vitest";
import { pepperedChef } from "./peppered-chef.ts";
import { proveOptionalSacrificeEntry } from "../../../testing/optional-sacrifice-entry.ts";
/** @covers lcy0lw1veb-a1 */
describe("Peppered Chef — optional sacrifice for temporary power", () => {
  proveOptionalSacrificeEntry(pepperedChef, "power");
});
