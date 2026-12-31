import { describe } from "vitest";
import { prototypePistol } from "./prototype-pistol.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";
/** @covers frzrplywc0-a1 */
describe("Prototype Pistol — Gun", () => {
  proveGunMustBeLoaded(prototypePistol);
});

import { proveTemporarySelfEntry } from "../../../testing/temporary-self-entry.ts";
/** @covers frzrplywc0-a2 */
describe("Prototype Pistol — temporary entry power", () =>
  proveTemporarySelfEntry(prototypePistol, "frzrplywc0-a2", true));
