import { describe } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { surgingSearch } from "./surging-search.ts";
import { stormbladeSquire } from "../allies/stormblade-squire.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { proveScavengeToHand } from "../../../testing/scavenge-to-hand.ts";

/** @covers h0vBIZjzrI-a2 */
describe("Surging Search — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: surgingSearch });
});

/** @covers h0vBIZjzrI-a1 */
proveScavengeToHand(surgingSearch, 6, stormbladeSquire, blitzMage);
