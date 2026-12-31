import { describe } from "vitest";
import { capriciousLynx } from "./capricious-lynx.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers v1au7t9m4m-a1 */
describe("Capricious Lynx Pride", () => {
  provePrideAlly({ card: capriciousLynx, power: 3, pride: 4 });
});

import { proveTemporarySelfEntry } from "../../../testing/temporary-self-entry.ts";
/** @covers v1au7t9m4m-a2 */
describe("Capricious Lynx — temporary ability removal", () =>
  proveTemporarySelfEntry(capriciousLynx, "v1au7t9m4m-a2", false));
